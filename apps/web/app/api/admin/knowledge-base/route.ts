import { createAdminPreferencesService, prisma } from "@operator-inbox/db";
import { knowledgeBaseStateSchema, z } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

const knowledgeBaseRequestSchema = z.object({
  tenantSlug: z.string().default("quicklaunch-demo"),
  knowledgeBase: knowledgeBaseStateSchema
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
    const knowledgeBase = await createAdminPreferencesService(prisma).getKnowledgeBase(tenantSlug);

    return Response.json({
      ok: true,
      knowledgeBase
    });
  } catch (error) {
    return jsonError(error, "admin.knowledge-base.get");
  }
}

export async function POST(request: Request) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const body = await parseJsonBody(request, knowledgeBaseRequestSchema);
    const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const saved = await createAdminPreferencesService(prisma).saveKnowledgeBase(
      tenantSlug,
      body.knowledgeBase
    );

    return Response.json({
      ok: true,
      knowledgeBase: saved
    });
  } catch (error) {
    return jsonError(error, "admin.knowledge-base.post");
  }
}
