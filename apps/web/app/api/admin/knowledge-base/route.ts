import { createAdminPreferencesService, prisma } from "@operator-inbox/db";
import { knowledgeBaseStateSchema } from "@operator-inbox/shared";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
  const knowledgeBase = await createAdminPreferencesService(prisma).getKnowledgeBase(tenantSlug);

  return Response.json({
    ok: true,
    knowledgeBase
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    tenantSlug?: string;
    knowledgeBase?: unknown;
  };
  const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
  const knowledgeBase = knowledgeBaseStateSchema.parse(body.knowledgeBase);
  const saved = await createAdminPreferencesService(prisma).saveKnowledgeBase(tenantSlug, knowledgeBase);

  return Response.json({
    ok: true,
    knowledgeBase: saved
  });
}
