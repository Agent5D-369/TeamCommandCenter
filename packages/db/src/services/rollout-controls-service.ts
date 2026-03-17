import type { PrismaClient } from "@prisma/client";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import {
  releaseMetadataSchema,
  rolloutDashboardSchema,
  safeConfigMigrationPlanSchema,
  type ReleaseChannel,
  type ReleaseMetadata,
  type RolloutDashboard,
  type SafeConfigMigrationPlan,
  type UsageMeterSummaryItem,
  type UsageWarning
} from "@operator-inbox/shared";
import { createEventLogRepository } from "../repositories/event-log-repository";
import { createFeatureFlagRepository } from "../repositories/feature-flag-repository";
import { createSystemSettingRepository } from "../repositories/system-setting-repository";
import { createTenantConfigVersionRepository } from "../repositories/tenant-config-version-repository";
import { createUsageMeterRepository } from "../repositories/usage-meter-repository";

const releaseMetadataKey = "release_metadata";

const usageMetricCatalog: Array<{
  metricKey:
    | "interactions_processed"
    | "proposals_generated"
    | "artifacts_stored"
    | "emails_ingested"
    | "telegram_messages_processed"
    | "model_requests"
    | "model_tokens";
  label: string;
  unit: string;
  warningThreshold: number;
  criticalThreshold: number;
}> = [
  {
    metricKey: "interactions_processed",
    label: "Interactions processed",
    unit: "count",
    warningThreshold: 250,
    criticalThreshold: 500
  },
  {
    metricKey: "proposals_generated",
    label: "Proposals generated",
    unit: "count",
    warningThreshold: 150,
    criticalThreshold: 300
  },
  {
    metricKey: "artifacts_stored",
    label: "Artifacts stored",
    unit: "count",
    warningThreshold: 400,
    criticalThreshold: 800
  },
  {
    metricKey: "emails_ingested",
    label: "Emails ingested",
    unit: "count",
    warningThreshold: 150,
    criticalThreshold: 300
  },
  {
    metricKey: "telegram_messages_processed",
    label: "Telegram messages processed",
    unit: "count",
    warningThreshold: 200,
    criticalThreshold: 400
  },
  {
    metricKey: "model_requests",
    label: "Provider calls",
    unit: "count",
    warningThreshold: 150,
    criticalThreshold: 300
  },
  {
    metricKey: "model_tokens",
    label: "Estimated AI usage",
    unit: "tokens",
    warningThreshold: 120000,
    criticalThreshold: 240000
  }
];

function formatPeriodLabel(referenceDate: Date) {
  return `${referenceDate.getUTCFullYear()}-${String(referenceDate.getUTCMonth() + 1).padStart(2, "0")}`;
}

function makeReleaseMetadata(
  appVersion: string,
  releaseChannel: ReleaseChannel,
  value: unknown
): ReleaseMetadata {
  const fallback = {
    appVersion,
    releaseChannel,
    rolloutNotes: "Internal rollout controls active for this tenant.",
    migrationNotes: ["Use candidate config versions before promoting changes."],
    updatedAt: new Date().toISOString()
  };

  return releaseMetadataSchema.parse({
    ...fallback,
    ...(value && typeof value === "object" ? value : {})
  });
}

function buildUsageWarning(
  metricKey: UsageMeterSummaryItem["metricKey"],
  label: string,
  counter: number,
  warningThreshold: number,
  criticalThreshold: number
): UsageWarning | null {
  if (counter >= criticalThreshold) {
    return {
      metricKey,
      level: "critical",
      message: `${label} is above the critical threshold.`,
      currentValue: counter,
      threshold: criticalThreshold
    };
  }

  if (counter >= warningThreshold) {
    return {
      metricKey,
      level: "warning",
      message: `${label} is above the warning threshold.`,
      currentValue: counter,
      threshold: warningThreshold
    };
  }

  return null;
}

export function buildSafeConfigMigrationPlan(input: {
  currentVersion: number;
  currentSchemaVersion: number;
  nextSchemaVersion?: number;
  releaseChannel: ReleaseChannel;
  notes: string[];
}): SafeConfigMigrationPlan {
  const schemaVersion = input.nextSchemaVersion ?? input.currentSchemaVersion;
  const warnings: string[] = [];

  if (schemaVersion > input.currentSchemaVersion + 1) {
    warnings.push("Schema version jumps should be reviewed before rollout.");
  }

  if (input.releaseChannel === "stable" && input.notes.length === 0) {
    warnings.push("Stable rollout candidates should include migration notes.");
  }

  return safeConfigMigrationPlanSchema.parse({
    nextVersion: input.currentVersion + 1,
    schemaVersion,
    releaseChannel: input.releaseChannel,
    notes: input.notes,
    warnings
  });
}

export function createRolloutControlsService(prisma: PrismaClient) {
  const usageMeters = createUsageMeterRepository(prisma);
  const featureFlags = createFeatureFlagRepository(prisma);
  const configVersions = createTenantConfigVersionRepository(prisma);
  const systemSettings = createSystemSettingRepository(prisma);
  const eventLogs = createEventLogRepository(prisma);

  return {
    async recordUsage(
      tenantId: string,
      metrics: Array<{
        metricKey:
          | "interactions_ingested"
          | "interactions_processed"
          | "proposals_generated"
          | "proposal_items_generated"
          | "approvals_completed"
          | "artifacts_stored"
          | "emails_ingested"
          | "telegram_messages_processed"
          | "model_requests"
          | "model_tokens";
        amount: number;
        unit?: string;
      }>,
      referenceDate = new Date()
    ) {
      for (const metric of metrics) {
        if (metric.amount <= 0) {
          continue;
        }

        await usageMeters.increment(
          tenantId,
          metric.metricKey,
          metric.amount,
          metric.unit ?? "count",
          referenceDate
        );
      }
    },

    async getDashboard(tenantSlug: string, referenceDate = new Date()): Promise<RolloutDashboard> {
      const runtime = getServerRuntimeConfig();
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        },
        include: {
          currentConfigVersion: true
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const [usageEntries, flagEntries, configEntries, releaseMetadataSetting] = await Promise.all([
        usageMeters.listForPeriod(tenant.id, referenceDate),
        featureFlags.listForTenant(tenant.id),
        configVersions.listForTenant(tenant.id),
        systemSettings.findTenantSetting(tenant.id, releaseMetadataKey)
      ]);

      const usageMap = new Map(usageEntries.map((entry) => [entry.metricKey, entry]));
      const metrics = usageMetricCatalog.map((definition) => {
        const entry = usageMap.get(definition.metricKey);
        const counter = Number(entry?.counter ?? 0n);
        const warning = buildUsageWarning(
          definition.metricKey,
          definition.label,
          counter,
          definition.warningThreshold,
          definition.criticalThreshold
        );

        return {
          metricKey: definition.metricKey,
          label: definition.label,
          counter,
          unit: entry?.unit ?? definition.unit,
          warning
        };
      });
      const warnings = metrics.flatMap((metric) => (metric.warning ? [metric.warning] : []));
      const releaseMetadata = makeReleaseMetadata(
        runtime.appVersion,
        tenant.releaseChannel,
        releaseMetadataSetting?.valueJson
      );
      const snapshotStub = {
        tenantSlug: tenant.slug,
        generatedAt: new Date().toISOString(),
        releaseChannel: tenant.releaseChannel,
        appVersion: runtime.appVersion,
        activeConfigVersion: tenant.currentConfigVersion
          ? {
              id: tenant.currentConfigVersion.id,
              version: tenant.currentConfigVersion.version,
              schemaVersion: tenant.currentConfigVersion.schemaVersion
            }
          : null,
        featureFlags: flagEntries.map((flag) => ({
          key: flag.key,
          enabled: flag.enabled,
          releaseChannel: flag.releaseChannel ?? null
        })),
        usageSummary: metrics
      };

      return rolloutDashboardSchema.parse({
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        tenantReleaseChannel: tenant.releaseChannel,
        appVersion: runtime.appVersion,
        releaseMetadata,
        usage: {
          periodLabel: formatPeriodLabel(referenceDate),
          metrics,
          warnings
        },
        featureFlags: flagEntries,
        configVersions: configEntries,
        activeConfigVersionId: tenant.currentConfigVersionId,
        snapshotStub
      });
    },

    async updateFeatureFlag(input: {
      tenantSlug: string;
      key: string;
      enabled: boolean;
      releaseChannel?: ReleaseChannel | null;
      actorUserId?: string | null;
    }) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: input.tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${input.tenantSlug} was not found.`);
      }

      const updated = await featureFlags.upsertFlag({
        tenantId: tenant.id,
        key: input.key,
        enabled: input.enabled,
        releaseChannel: input.releaseChannel ?? null
      });

      await eventLogs.append({
        tenantId: tenant.id,
        entityType: "feature_flag",
        entityId: updated.id,
        eventType: "feature_flag.updated",
        actorType: input.actorUserId ? "user" : "system",
        actorUserId: input.actorUserId ?? null,
        payloadJson: {
          key: updated.key,
          enabled: updated.enabled,
          releaseChannel: updated.releaseChannel
        }
      });

      return updated;
    },

    async saveReleaseMetadata(input: {
      tenantSlug: string;
      releaseChannel: ReleaseChannel;
      rolloutNotes: string;
      migrationNotes: string[];
      actorUserId?: string | null;
    }) {
      const runtime = getServerRuntimeConfig();
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: input.tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${input.tenantSlug} was not found.`);
      }

      await prisma.tenant.update({
        where: {
          id: tenant.id
        },
        data: {
          releaseChannel: input.releaseChannel
        }
      });

      const metadata = makeReleaseMetadata(runtime.appVersion, input.releaseChannel, {
        appVersion: runtime.appVersion,
        releaseChannel: input.releaseChannel,
        rolloutNotes: input.rolloutNotes,
        migrationNotes: input.migrationNotes,
        updatedAt: new Date().toISOString()
      });

      await systemSettings.upsertTenantSetting(
        tenant.id,
        releaseMetadataKey,
        metadata,
        "Rollout notes, migration notes, and release metadata for operator review."
      );

      await eventLogs.append({
        tenantId: tenant.id,
        entityType: "tenant",
        entityId: tenant.id,
        eventType: "tenant.release_metadata_updated",
        actorType: input.actorUserId ? "user" : "system",
        actorUserId: input.actorUserId ?? null,
        payloadJson: {
          releaseChannel: input.releaseChannel,
          rolloutNotesLength: input.rolloutNotes.length,
          migrationNoteCount: input.migrationNotes.length
        }
      });

      return metadata;
    },

    async createCandidateConfigVersion(input: {
      tenantSlug: string;
      schemaVersion?: number;
      notes: string[];
      actorUserId?: string | null;
    }) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: input.tenantSlug
        },
        include: {
          currentConfigVersion: true
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${input.tenantSlug} was not found.`);
      }

      const migrationPlan = buildSafeConfigMigrationPlan({
        currentVersion: tenant.currentConfigVersion?.version ?? 0,
        currentSchemaVersion: tenant.currentConfigVersion?.schemaVersion ?? 1,
        releaseChannel: tenant.releaseChannel,
        notes: input.notes,
        ...(input.schemaVersion ? { nextSchemaVersion: input.schemaVersion } : {})
      });
      const created = await configVersions.createCandidateFromCurrent({
        tenantId: tenant.id,
        createdByUserId: input.actorUserId ?? null,
        schemaVersion: migrationPlan.schemaVersion,
        releaseChannel: migrationPlan.releaseChannel,
        notes: migrationPlan.notes.join("\n"),
        configPatch: {
          migrationPlan
        }
      });

      await eventLogs.append({
        tenantId: tenant.id,
        entityType: "tenant_config_version",
        entityId: created.id,
        eventType: "tenant_config_version.candidate_created",
        actorType: input.actorUserId ? "user" : "system",
        actorUserId: input.actorUserId ?? null,
        payloadJson: {
          version: created.version,
          schemaVersion: created.schemaVersion,
          warnings: migrationPlan.warnings
        }
      });

      return {
        configVersion: created,
        migrationPlan
      };
    },

    async activateConfigVersion(input: {
      tenantSlug: string;
      versionId: string;
      actorUserId?: string | null;
    }) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: input.tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${input.tenantSlug} was not found.`);
      }

      const activated = await configVersions.activateVersion(tenant.id, input.versionId);

      await eventLogs.append({
        tenantId: tenant.id,
        entityType: "tenant_config_version",
        entityId: activated.id,
        eventType: "tenant_config_version.activated",
        actorType: input.actorUserId ? "user" : "system",
        actorUserId: input.actorUserId ?? null,
        payloadJson: {
          version: activated.version,
          schemaVersion: activated.schemaVersion
        }
      });

      return activated;
    }
  };
}
