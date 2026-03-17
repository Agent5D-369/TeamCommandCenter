import { opsAdminWizardStateSchema, wizardStepSchema, z } from "@operator-inbox/shared";
import { getOpsAdminWizardState, prisma, saveOpsAdminWizardState } from "@operator-inbox/db";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

const wizardRequestSchema = z.object({
  tenantSlug: z.string().default("quicklaunch-demo"),
  currentStep: wizardStepSchema.default("tenant_basics"),
  state: opsAdminWizardStateSchema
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
    const state = await getOpsAdminWizardState(prisma, tenantSlug);

    return Response.json({
      ok: true,
      tenantSlug,
      persistence: "database",
      state
    });
  } catch (error) {
    return jsonError(error, "admin.ops-wizard.get");
  }
}

export async function POST(request: Request) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const body = await parseJsonBody(request, wizardRequestSchema);
    const tenantSlug = body.tenantSlug ?? "quicklaunch-demo";
    await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
    const saved = await saveOpsAdminWizardState(
      prisma,
      tenantSlug,
      {
        ...body.state,
        gmailStatusPlaceholder: body.state.gmailStatusPlaceholder ?? "not_configured"
      },
      body.currentStep ?? "tenant_basics"
    );

    return Response.json({
      ok: true,
      persistence: "database",
      state: saved
    });
  } catch (error) {
    return jsonError(error, "admin.ops-wizard.post");
  }
}
