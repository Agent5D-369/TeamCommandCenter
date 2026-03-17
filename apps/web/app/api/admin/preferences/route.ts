import { createAdminPreferencesService, prisma } from "@operator-inbox/db";
import { tenantPreferencesSchema, z } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

const preferencesRequestSchema = z.object({
  tenantSlug: z.string().default("quicklaunch-demo"),
  preferences: tenantPreferencesSchema
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const preferences = await createAdminPreferencesService(prisma).getPreferences(tenantSlug);

    return Response.json({
      ok: true,
      preferences
    });
  } catch (error) {
    return jsonError(error, "admin.preferences.get");
  }
}

export async function POST(request: Request) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const body = await parseJsonBody(request, preferencesRequestSchema);
    const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const saved = await createAdminPreferencesService(prisma).savePreferences(
      tenantSlug,
      body.preferences
    );

    return Response.json({
      ok: true,
      preferences: saved
    });
  } catch (error) {
    return jsonError(error, "admin.preferences.post");
  }
}
