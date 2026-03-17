import { createTelegramAdminService, prisma } from "@operator-inbox/db";
import { telegramAdminStateSchema } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const state = await createTelegramAdminService(prisma).getAdminState(tenantSlug);

    return Response.json({
      ok: true,
      persistence: "database",
      state
    });
  } catch (error) {
    return jsonError(error, "admin.source-mapping.get");
  }
}

export async function POST(request: Request) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const state = await parseJsonBody(request, telegramAdminStateSchema);
    await requireTenantMembership(prisma, state.tenantSlug, session, ["admin"]);
    const saved = await createTelegramAdminService(prisma).saveAdminState(state);

    return Response.json({
      ok: true,
      persistence: "database",
      state: saved
    });
  } catch (error) {
    return jsonError(error, "admin.source-mapping.post");
  }
}
