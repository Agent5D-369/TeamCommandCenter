import { createTelegramAdminService, prisma } from "@operator-inbox/db";
import { telegramAdminStateSchema } from "@operator-inbox/shared";
import { getServerRuntimeConfig } from "@operator-inbox/config";

const runtime = getServerRuntimeConfig();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";

  try {
    const state = await createTelegramAdminService(prisma).getAdminState(tenantSlug);

    return Response.json({
      ok: true,
      persistence: "database",
      state
    });
  } catch (error) {
    if (!runtime.demoMode) {
      return Response.json(
        {
          ok: false,
          message: error instanceof Error ? error.message : "Failed to load source mappings."
        },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      persistence: "demo-fallback",
      state: {
        tenantSlug,
        sources: [],
        linkedUsers: []
      }
    });
  }
}

export async function POST(request: Request) {
  const state = telegramAdminStateSchema.parse(await request.json());

  try {
    const saved = await createTelegramAdminService(prisma).saveAdminState(state);

    return Response.json({
      ok: true,
      persistence: "database",
      state: saved
    });
  } catch (error) {
    if (!runtime.demoMode) {
      return Response.json(
        {
          ok: false,
          message: error instanceof Error ? error.message : "Failed to save source mappings."
        },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      persistence: "demo-fallback",
      state
    });
  }
}
