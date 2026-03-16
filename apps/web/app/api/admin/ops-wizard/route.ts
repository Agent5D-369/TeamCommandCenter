import {
  createDefaultWizardState,
  opsAdminWizardStateSchema,
  wizardStepSchema
} from "@operator-inbox/shared";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { getOpsAdminWizardState, prisma, saveOpsAdminWizardState } from "@operator-inbox/db";

const runtime = getServerRuntimeConfig();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";

  try {
    const state = await getOpsAdminWizardState(prisma, tenantSlug);

    return Response.json({
      ok: true,
      tenantSlug,
      persistence: "database",
      state
    });
  } catch (error) {
    if (!runtime.demoMode) {
      return Response.json(
        {
          ok: false,
          message: error instanceof Error ? error.message : "Failed to load wizard state."
        },
        { status: 500 }
      );
    }

    const fallback = createDefaultWizardState({
      tenantName: "QuickLaunch Demo Tenant",
      tenantSlug,
      adminName: "Demo Admin",
      adminEmail: "admin@quicklaunch.demo"
    });

    return Response.json({
      ok: true,
      tenantSlug,
      persistence: "demo-fallback",
      state: fallback
    });
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    tenantSlug?: string;
    currentStep?: string;
    state?: unknown;
  };

  const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
  const currentStep = wizardStepSchema.parse(body.currentStep ?? "tenant_basics");
  const state = opsAdminWizardStateSchema.parse(body.state);

  try {
    const saved = await saveOpsAdminWizardState(prisma, tenantSlug, state, currentStep);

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
          message: error instanceof Error ? error.message : "Failed to save wizard state."
        },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      persistence: "demo-fallback",
      state: {
        ...state,
        currentStep
      }
    });
  }
}
