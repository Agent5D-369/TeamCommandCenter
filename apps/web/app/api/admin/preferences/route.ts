import { createAdminPreferencesService, prisma } from "@operator-inbox/db";
import { tenantPreferencesSchema } from "@operator-inbox/shared";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
  const preferences = await createAdminPreferencesService(prisma).getPreferences(tenantSlug);

  return Response.json({
    ok: true,
    preferences
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    tenantSlug?: string;
    preferences?: unknown;
  };
  const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
  const preferences = tenantPreferencesSchema.parse(body.preferences);
  const saved = await createAdminPreferencesService(prisma).savePreferences(tenantSlug, preferences);

  return Response.json({
    ok: true,
    preferences: saved
  });
}
