import type { Prisma, PrismaClient } from "@prisma/client";
import {
  buildReadyChecklist,
  createDefaultWizardState,
  createOnboardingInterviewState,
  generateVaultInboxAddress,
  generateVaultInboxRoute,
  type OpsAdminWizardState,
  type TenantProvisioningInput
} from "@operator-inbox/shared";

const queueDefinitions = [
  {
    key: "Support",
    name: "Support Queue",
    visibility: "standard"
  },
  {
    key: "Sales",
    name: "Sales Queue",
    visibility: "standard"
  },
  {
    key: "Ops",
    name: "Ops Queue",
    visibility: "standard"
  },
  {
    key: "Leadership",
    name: "Leadership Queue",
    visibility: "restricted"
  }
] as const;

const toJson = (value: Prisma.InputJsonValue): Prisma.InputJsonValue => value;

export type ProvisionTenantResult = {
  tenantId: string;
  tenantSlug: string;
  adminUserId: string;
  vaultInboxAddress: string;
  vaultInboxRoute: string;
  wizardState: OpsAdminWizardState;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildFeatureFlags() {
  return [
    {
      key: "approval_inbox_batching",
      type: "boolean",
      enabled: true,
      description: "Enable batch actions in Approval Inbox.",
      releaseChannel: "alpha",
      configJson: {}
    },
    {
      key: "proposal_risk_scoring",
      type: "ops_preview",
      enabled: true,
      description: "Expose risk scoring on proposal cards.",
      releaseChannel: "alpha",
      configJson: {}
    },
    {
      key: "ops_admin_wizard",
      type: "boolean",
      enabled: true,
      description: "Enable done-with-you tenant onboarding wizard.",
      releaseChannel: "alpha",
      configJson: {}
    }
  ] as const;
}

function buildEmailSourceConfig(emailPathSelection: TenantProvisioningInput["emailPathSelection"]) {
  if (emailPathSelection === "gmail_oauth_readonly") {
    return {
      mode: "gmail_readonly" as const,
      gmailOauthReadonlyStatus: "pending" as const,
      configJson: {
        provider: "google_workspace",
        status: "placeholder_pending_oauth"
      }
    };
  }

  return {
    mode: "vault_inbox_forwarding" as const,
    gmailOauthReadonlyStatus: "not_configured" as const,
    configJson: {
      provider: "vault_inbox_forwarding",
      status: "placeholder_forwarding_path"
    }
  };
}

export async function provisionTenant(
  prisma: PrismaClient,
  input: TenantProvisioningInput
): Promise<ProvisionTenantResult> {
  const tenantSlug = slugify(input.tenantSlug || input.tenantName);
  const defaultTimezone = input.defaultTimezone ?? "America/Guatemala";
  const emailPathSelection = input.emailPathSelection ?? "forwarding";
  const vaultInboxAddress = generateVaultInboxAddress(tenantSlug);
  const vaultInboxRoute = generateVaultInboxRoute(tenantSlug);
  const wizardState = createDefaultWizardState({
    ...input,
    tenantSlug,
    defaultTimezone,
    emailPathSelection
  });
  const interviewState = createOnboardingInterviewState(wizardState);

  const adminUser = await prisma.user.upsert({
    where: {
      email: input.adminEmail
    },
    update: {
      fullName: input.adminName,
      status: "active"
    },
    create: {
      email: input.adminEmail,
      fullName: input.adminName,
      status: "active"
    }
  });

  const tenant = await prisma.tenant.upsert({
    where: {
      slug: tenantSlug
    },
    update: {
      name: input.tenantName,
      status: "active",
      releaseChannel: "alpha",
      defaultTimezone
    },
    create: {
      slug: tenantSlug,
      name: input.tenantName,
      status: "active",
      releaseChannel: "alpha",
      defaultTimezone
    }
  });

  await prisma.membership.upsert({
    where: {
      tenantId_userId: {
        tenantId: tenant.id,
        userId: adminUser.id
      }
    },
    update: {
      role: "admin",
      queueScopeJson: toJson({
        allow: queueDefinitions.map((queue) => queue.key)
      })
    },
    create: {
      tenantId: tenant.id,
      userId: adminUser.id,
      role: "admin",
      queueScopeJson: toJson({
        allow: queueDefinitions.map((queue) => queue.key)
      })
    }
  });

  await prisma.adminUser.upsert({
    where: {
      tenantId_userId: {
        tenantId: tenant.id,
        userId: adminUser.id
      }
    },
    update: {
      title: "Tenant Administrator",
      isPrimary: true
    },
    create: {
      tenantId: tenant.id,
      userId: adminUser.id,
      title: "Tenant Administrator",
      isPrimary: true
    }
  });

  const queueRecords = await Promise.all(
    queueDefinitions.map((queue) =>
      prisma.queue.upsert({
        where: {
          tenantId_key: {
            tenantId: tenant.id,
            key: queue.key
          }
        },
        update: {
          name: queue.name,
          visibility: queue.visibility,
          description: `${queue.name} for governed queue operations.`
        },
        create: {
          tenantId: tenant.id,
          key: queue.key,
          name: queue.name,
          visibility: queue.visibility,
          description: `${queue.name} for governed queue operations.`
        }
      })
    )
  );

  const opsQueue = queueRecords.find((queue) => queue.key === "Ops");
  const emailSourceConfig = buildEmailSourceConfig(emailPathSelection);

  const mailbox = await prisma.mailbox.upsert({
    where: {
      tenantId_emailAddress: {
        tenantId: tenant.id,
        emailAddress: vaultInboxAddress
      }
    },
    update: {
      queueId: opsQueue?.id ?? null,
      name: "Vault Inbox",
      mailboxType: "vault_inbox",
      vaultInboxRoute,
      gmailOauthReadonlyStatus: emailSourceConfig.gmailOauthReadonlyStatus,
      routingRulesJson: toJson({
        defaultQueue: "Ops",
        routeByAddress: true
      }),
      captureRulesJson: toJson({
        emailPathSelection,
        allowForwarding: true,
        allowCc: true,
        allowBcc: true
      }),
      isDefault: true
    },
    create: {
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      name: "Vault Inbox",
      emailAddress: vaultInboxAddress,
      mailboxType: "vault_inbox",
      vaultInboxRoute,
      gmailOauthReadonlyStatus: emailSourceConfig.gmailOauthReadonlyStatus,
      routingRulesJson: toJson({
        defaultQueue: "Ops",
        routeByAddress: true
      }),
      captureRulesJson: toJson({
        emailPathSelection,
        allowForwarding: true,
        allowCc: true,
        allowBcc: true
      }),
      isDefault: true
    }
  });

  const emailSource = await prisma.source.upsert({
    where: {
      id: `${tenant.id}-email-primary`
    },
    update: {
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      kind: "email",
      mode: emailSourceConfig.mode,
      status: "active",
      displayName: "Primary Email Intake",
      allowedUserIdsJson: toJson([adminUser.id]),
      configJson: toJson(emailSourceConfig.configJson)
    },
    create: {
      id: `${tenant.id}-email-primary`,
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      kind: "email",
      mode: emailSourceConfig.mode,
      status: "active",
      displayName: "Primary Email Intake",
      allowedUserIdsJson: toJson([adminUser.id]),
      configJson: toJson(emailSourceConfig.configJson)
    }
  });

  await prisma.mailbox.update({
    where: {
      id: mailbox.id
    },
    data: {
      sourceId: emailSource.id
    }
  });

  const telegramModes = [
    {
      id: `${tenant.id}-telegram-dm`,
      mode: "telegram_dm" as const,
      displayName: "Telegram DM Placeholder"
    },
    {
      id: `${tenant.id}-telegram-full-capture`,
      mode: "telegram_full_capture" as const,
      displayName: "Telegram Full-Capture Placeholder"
    },
    {
      id: `${tenant.id}-telegram-mention-only`,
      mode: "telegram_mention_only" as const,
      displayName: "Telegram Mention-Only Placeholder"
    }
  ] as const;

  await Promise.all(
    telegramModes.map((telegramSource) =>
      prisma.source.upsert({
        where: {
          id: telegramSource.id
        },
        update: {
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          kind: "telegram",
          mode: telegramSource.mode,
          status: "paused",
          displayName: telegramSource.displayName,
          allowedUserIdsJson: toJson([]),
          configJson: toJson({
            placeholder: true,
            botUsername: wizardState.telegram.botUsernamePlaceholder
          })
        },
        create: {
          id: telegramSource.id,
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          kind: "telegram",
          mode: telegramSource.mode,
          status: "paused",
          displayName: telegramSource.displayName,
          allowedUserIdsJson: toJson([]),
          configJson: toJson({
            placeholder: true,
            botUsername: wizardState.telegram.botUsernamePlaceholder
          })
        }
      })
    )
  );

  await prisma.project.upsert({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug: "ops-inbox"
      }
    },
    update: {
      queueId: opsQueue?.id ?? null,
      name: "Ops Inbox",
      description: "Default onboarding and approvals project.",
      status: "active",
      metadataJson: toJson({
        provisioned: true
      })
    },
    create: {
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      name: "Ops Inbox",
      slug: "ops-inbox",
      description: "Default onboarding and approvals project.",
      status: "active",
      metadataJson: toJson({
        provisioned: true
      })
    }
  });

  await prisma.featureFlag.deleteMany({
    where: {
      tenantId: tenant.id
    }
  });

  await prisma.featureFlag.createMany({
    data: buildFeatureFlags().map((flag) => ({
      tenantId: tenant.id,
      key: flag.key,
      type: flag.type,
      enabled: flag.enabled,
      description: flag.description,
      releaseChannel: flag.releaseChannel,
      configJson: flag.configJson
    }))
  });

  const configVersion = await prisma.tenantConfigVersion.create({
    data: {
      tenantId: tenant.id,
      version:
        (await prisma.tenantConfigVersion.count({
          where: {
            tenantId: tenant.id
          }
        })) + 1,
      schemaVersion: 1,
      releaseChannel: "alpha",
      rolloutStatus: "active",
      createdByUserId: adminUser.id,
      activatedAt: new Date(),
      notes: "Provisioned via tenant bootstrap flow.",
      configJson: toJson({
        onboarding: {
          wizard: wizardState,
          interview: interviewState
        },
        emailPathSelection,
        enabledQueues: wizardState.selectedQueues
      })
    }
  });

  await prisma.tenant.update({
    where: {
      id: tenant.id
    },
    data: {
      currentConfigVersionId: configVersion.id
    }
  });

  const systemSettings = [
    {
      key: "ops_admin_wizard_state",
      valueJson: toJson(wizardState)
    },
    {
      key: "onboarding_interview_state",
      valueJson: toJson(interviewState)
    },
    {
      key: "ready_checklist",
      valueJson: toJson(buildReadyChecklist(wizardState))
    }
  ] as const;

  for (const setting of systemSettings) {
    const existing = await prisma.systemSetting.findFirst({
      where: {
        tenantId: tenant.id,
        scope: "tenant",
        key: setting.key,
        deletedAt: null
      }
    });

    if (existing) {
      await prisma.systemSetting.update({
        where: {
          id: existing.id
        },
        data: {
          valueJson: setting.valueJson,
          description: "Provisioning-owned onboarding state"
        }
      });
      continue;
    }

    await prisma.systemSetting.create({
      data: {
        tenantId: tenant.id,
        scope: "tenant",
        key: setting.key,
        valueJson: setting.valueJson,
        description: "Provisioning-owned onboarding state"
      }
    });
  }

  await prisma.eventLog.create({
    data: {
      tenantId: tenant.id,
      entityType: "tenant",
      entityId: tenant.id,
      eventType: "tenant.provisioned",
      actorType: "system",
      payloadJson: toJson({
        tenantSlug,
        vaultInboxAddress,
        emailPathSelection
      })
    }
  });

  return {
    tenantId: tenant.id,
    tenantSlug,
    adminUserId: adminUser.id,
    vaultInboxAddress,
    vaultInboxRoute,
    wizardState: {
      ...wizardState,
      readyChecklist: buildReadyChecklist(wizardState)
    }
  };
}
