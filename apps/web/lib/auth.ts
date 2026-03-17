import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import type { Membership, QueueName } from "@operator-inbox/shared";

type AuthMembershipRecord = {
  tenantId: string;
  role: Membership["role"];
  queueScopeJson: unknown;
  tenant: {
    slug: string;
  };
  user: {
    id: string;
    email: string;
    fullName: string;
    passwordHash: string | null;
  };
};

type TenantMembershipRecord = {
  role: Membership["role"];
};

type AuthPrismaClient = {
  membership: {
    findFirst(args: unknown): Promise<unknown>;
  };
  user: {
    update(args: unknown): Promise<unknown>;
  };
};

const sessionCookieName = "operator_inbox_session";
const sessionDurationSeconds = 60 * 60 * 12;

export type AppSession = {
  userId: string;
  email: string;
  fullName: string;
  tenantId: string;
  tenantSlug: string;
  role: Membership["role"];
  allowedQueues: QueueName[] | null;
  expiresAt: number;
};

function toBase64Url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function fromBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function getSignature(value: string) {
  return createHmac("sha256", getServerRuntimeConfig().authSecret).update(value).digest("base64url");
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derivedKey}`;
}

export function verifyPassword(password: string, passwordHash: string | null | undefined) {
  if (!passwordHash) {
    return false;
  }

  const [algorithm, salt, expected] = passwordHash.split("$");

  if (algorithm !== "scrypt" || !salt || !expected) {
    return false;
  }

  const actual = scryptSync(password, salt, 64).toString("hex");

  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

export function createSignedSession(session: Omit<AppSession, "expiresAt">, now = Date.now()) {
  const payload: AppSession = {
    ...session,
    expiresAt: now + sessionDurationSeconds * 1000
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = getSignature(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function verifySignedSession(rawValue: string | undefined | null): AppSession | null {
  if (!rawValue) {
    return null;
  }

  const [encodedPayload, signature] = rawValue.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = getSignature(encodedPayload);

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length) {
    return null;
  }

  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(fromBase64Url(encodedPayload)) as AppSession;

    if (payload.expiresAt <= Date.now()) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies() {
  const cookieStore = await cookies();
  return verifySignedSession(cookieStore.get(sessionCookieName)?.value);
}

export function getSessionFromRequest(request: Request) {
  const cookieHeader = request.headers.get("cookie");

  if (!cookieHeader) {
    return null;
  }

  const targetCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));

  if (!targetCookie) {
    return null;
  }

  return verifySignedSession(targetCookie.slice(sessionCookieName.length + 1));
}

export async function setSessionCookie(value: string) {
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: getServerRuntimeConfig().nodeEnv === "production",
    path: "/",
    maxAge: sessionDurationSeconds
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: getServerRuntimeConfig().nodeEnv === "production",
    path: "/",
    maxAge: 0
  });
}

export async function requireAppSession() {
  const session = await getSessionFromCookies();

  if (!session) {
    redirect("/login");
  }

  return session;
}

export async function authenticateLocalUser(
  prisma: AuthPrismaClient,
  email: string,
  password: string,
  tenantSlug: string
) {
  const membership = (await prisma.membership.findFirst({
    where: {
      tenant: {
        slug: tenantSlug
      },
      deletedAt: null,
      user: {
        email,
        deletedAt: null,
        status: "active"
      }
    },
    include: {
      tenant: true,
      user: true
    }
  })) as AuthMembershipRecord | null;

  if (!membership || !verifyPassword(password, membership.user.passwordHash)) {
    return null;
  }

  await prisma.user.update({
    where: {
      id: membership.user.id
    },
    data: {
      lastLoginAt: new Date()
    }
  });

  const queueScope =
    membership.queueScopeJson && typeof membership.queueScopeJson === "object"
      ? (membership.queueScopeJson as Record<string, unknown>)
      : {};
  const allowedQueues = Array.isArray(queueScope.allow)
    ? queueScope.allow.filter(
        (value): value is QueueName =>
          value === "Support" || value === "Sales" || value === "Ops" || value === "Leadership"
      )
    : null;

  return {
    session: createSignedSession({
      userId: membership.user.id,
      email: membership.user.email,
      fullName: membership.user.fullName,
      tenantId: membership.tenantId,
      tenantSlug: membership.tenant.slug,
      role: membership.role,
      allowedQueues
    }),
    membership
  };
}

export async function requireTenantMembership(
  prisma: AuthPrismaClient,
  tenantSlug: string,
  session: AppSession,
  allowedRoles?: Membership["role"][]
) {
  const membership = (await prisma.membership.findFirst({
    where: {
      tenantId: session.tenantId,
      tenant: {
        slug: tenantSlug
      },
      userId: session.userId,
      deletedAt: null
    }
  })) as TenantMembershipRecord | null;

  if (!membership) {
    throw Object.assign(new Error("Membership not found for this tenant."), { status: 403 });
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw Object.assign(new Error("Not authorized for this route."), { status: 403 });
  }

  return membership;
}
