import { prisma } from "@operator-inbox/db";
import { z } from "@operator-inbox/shared";
import { authenticateLocalUser, setSessionCookie } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";
import { enforceRateLimit, getRequestFingerprint } from "@/lib/rate-limit";

const loginSchema = z.object({
  tenantSlug: z.string().default("quicklaunch-demo"),
  email: z.string().email(),
  password: z.string().min(8),
  next: z.string().default("/")
});

export async function POST(request: Request) {
  try {
    const rateLimit = enforceRateLimit(getRequestFingerprint(request, "auth-login"), 8, 60_000);

    if (!rateLimit.ok) {
      throw new HttpError(429, `Too many sign-in attempts. Retry in ${rateLimit.retryAfterSeconds}s.`);
    }

    const body = await parseJsonBody(request, loginSchema);
    const authenticated = await authenticateLocalUser(
      prisma,
      body.email,
      body.password,
      body.tenantSlug ?? "quicklaunch-demo"
    );

    if (!authenticated) {
      throw new HttpError(401, "Invalid email, password, or tenant membership.");
    }

    await setSessionCookie(authenticated.session);

    return Response.json({
      ok: true,
      redirectTo: body.next
    });
  } catch (error) {
    return jsonError(error, "auth.login");
  }
}
