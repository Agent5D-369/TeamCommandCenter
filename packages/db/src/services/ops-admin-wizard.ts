import type { Prisma, PrismaClient } from "@prisma/client";
import {
  buildReadyChecklist,
  createDefaultWizardState,
  createOnboardingInterviewState,
  opsAdminWizardStateSchema,
  type OpsAdminWizardState,
  type WizardStep
} from "@operator-inbox/shared";

const toJson = (value: Prisma.InputJsonValue): Prisma.InputJsonValue => value;

async function getTenantOrThrow(prisma: PrismaClient, tenantSlug: string) {
  const tenant = await prisma.tenant.findUnique({
    where: {
      slug: tenantSlug
    }
  });

  if (!tenant) {
    throw new Error(`Tenant ${tenantSlug} was not found.`);
  }

  return tenant;
}

export async function getOpsAdminWizardState(
  prisma: PrismaClient,
  tenantSlug: string
): Promise<OpsAdminWizardState> {
  const tenant = await getTenantOrThrow(prisma, tenantSlug);

  const existing = await prisma.systemSetting.findFirst({
    where: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "ops_admin_wizard_state",
      deletedAt: null
    }
  });

  if (existing) {
    const parsed = opsAdminWizardStateSchema.parse(existing.valueJson);

    return {
      ...parsed,
      readyChecklist: buildReadyChecklist(parsed)
    };
  }

  const fallback = createDefaultWizardState({
    tenantName: tenant.name,
    tenantSlug: tenant.slug,
    adminName: "Tenant Admin",
    adminEmail: "admin@example.com",
    defaultTimezone: tenant.defaultTimezone
  });

  await saveOpsAdminWizardState(prisma, tenantSlug, fallback, fallback.currentStep);

  return fallback;
}

export async function saveOpsAdminWizardState(
  prisma: PrismaClient,
  tenantSlug: string,
  state: OpsAdminWizardState,
  currentStep: WizardStep
) {
  const tenant = await getTenantOrThrow(prisma, tenantSlug);
  const normalizedState = {
    ...state,
    currentStep,
    readyChecklist: buildReadyChecklist({
      ...state,
      currentStep
    })
  };
  const interviewState = createOnboardingInterviewState(normalizedState);
  const existingWizardSetting = await prisma.systemSetting.findFirst({
    where: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "ops_admin_wizard_state",
      deletedAt: null
    }
  });
  const existingInterviewSetting = await prisma.systemSetting.findFirst({
    where: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "onboarding_interview_state",
      deletedAt: null
    }
  });

  if (existingWizardSetting) {
    await prisma.systemSetting.update({
      where: {
        id: existingWizardSetting.id
      },
      data: {
        valueJson: toJson(normalizedState)
      }
    });
  } else {
    await prisma.systemSetting.create({
      data: {
        tenantId: tenant.id,
        scope: "tenant",
        key: "ops_admin_wizard_state",
        valueJson: toJson(normalizedState),
        description: "Ops Admin Wizard incremental setup state"
      }
    });
  }

  if (existingInterviewSetting) {
    await prisma.systemSetting.update({
      where: {
        id: existingInterviewSetting.id
      },
      data: {
        valueJson: toJson(interviewState)
      }
    });
  } else {
    await prisma.systemSetting.create({
      data: {
        tenantId: tenant.id,
        scope: "tenant",
        key: "onboarding_interview_state",
        valueJson: toJson(interviewState),
        description: "Onboarding interview progress state"
      }
    });
  }

  const activeConfig = tenant.currentConfigVersionId
    ? await prisma.tenantConfigVersion.findUnique({
        where: {
          id: tenant.currentConfigVersionId
        }
      })
    : null;

  if (activeConfig) {
    const existingConfig =
      activeConfig.configJson && typeof activeConfig.configJson === "object"
        ? (activeConfig.configJson as Record<string, unknown>)
        : {};

    await prisma.tenantConfigVersion.update({
      where: {
        id: activeConfig.id
      },
      data: {
        configJson: toJson({
          ...existingConfig,
          onboarding: {
            wizard: normalizedState,
            interview: interviewState
          }
        })
      }
    });
  }

  return normalizedState;
}
