import { z } from "zod";
import {
  featureFlagSchema,
  releaseChannelSchema,
  tenantConfigVersionSchema,
  usageMetricKeySchema
} from "./domain";

export const usageWarningSchema = z.object({
  metricKey: usageMetricKeySchema,
  level: z.enum(["info", "warning", "critical"]),
  message: z.string(),
  currentValue: z.number().nonnegative(),
  threshold: z.number().nonnegative()
});

export const usageMeterSummaryItemSchema = z.object({
  metricKey: usageMetricKeySchema,
  label: z.string(),
  counter: z.number().nonnegative(),
  unit: z.string(),
  warning: usageWarningSchema.nullish()
});

export const releaseMetadataSchema = z.object({
  appVersion: z.string(),
  releaseChannel: releaseChannelSchema,
  rolloutNotes: z.string(),
  migrationNotes: z.array(z.string()),
  updatedAt: z.string().datetime()
});

export const supportSnapshotStubSchema = z.object({
  tenantSlug: z.string(),
  generatedAt: z.string().datetime(),
  releaseChannel: releaseChannelSchema,
  appVersion: z.string(),
  activeConfigVersion: z.object({
    id: z.string(),
    version: z.number().int().positive(),
    schemaVersion: z.number().int().positive()
  }).nullish(),
  featureFlags: z.array(
    z.object({
      key: z.string(),
      enabled: z.boolean(),
      releaseChannel: releaseChannelSchema.nullish()
    })
  ),
  usageSummary: z.array(usageMeterSummaryItemSchema)
});

export const safeConfigMigrationPlanSchema = z.object({
  nextVersion: z.number().int().positive(),
  schemaVersion: z.number().int().positive(),
  releaseChannel: releaseChannelSchema,
  notes: z.array(z.string()),
  warnings: z.array(z.string())
});

export const rolloutDashboardSchema = z.object({
  tenantId: z.string(),
  tenantSlug: z.string(),
  tenantName: z.string(),
  tenantReleaseChannel: releaseChannelSchema,
  appVersion: z.string(),
  releaseMetadata: releaseMetadataSchema,
  usage: z.object({
    periodLabel: z.string(),
    metrics: z.array(usageMeterSummaryItemSchema),
    warnings: z.array(usageWarningSchema)
  }),
  featureFlags: z.array(featureFlagSchema),
  configVersions: z.array(tenantConfigVersionSchema),
  activeConfigVersionId: z.string().nullish(),
  snapshotStub: supportSnapshotStubSchema
});

export const rolloutActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_flag"),
    tenantSlug: z.string(),
    key: z.string(),
    enabled: z.boolean(),
    releaseChannel: releaseChannelSchema.nullish(),
    actorUserId: z.string().nullish()
  }),
  z.object({
    action: z.literal("save_release_metadata"),
    tenantSlug: z.string(),
    releaseChannel: releaseChannelSchema,
    rolloutNotes: z.string(),
    migrationNotes: z.array(z.string()),
    actorUserId: z.string().nullish()
  }),
  z.object({
    action: z.literal("create_candidate_config"),
    tenantSlug: z.string(),
    schemaVersion: z.number().int().positive().nullish(),
    notes: z.array(z.string()),
    actorUserId: z.string().nullish()
  }),
  z.object({
    action: z.literal("activate_config"),
    tenantSlug: z.string(),
    versionId: z.string(),
    actorUserId: z.string().nullish()
  })
]);

export type UsageWarning = z.infer<typeof usageWarningSchema>;
export type UsageMeterSummaryItem = z.infer<typeof usageMeterSummaryItemSchema>;
export type ReleaseMetadata = z.infer<typeof releaseMetadataSchema>;
export type SupportSnapshotStub = z.infer<typeof supportSnapshotStubSchema>;
export type SafeConfigMigrationPlan = z.infer<typeof safeConfigMigrationPlanSchema>;
export type RolloutDashboard = z.infer<typeof rolloutDashboardSchema>;
export type RolloutAction = z.infer<typeof rolloutActionSchema>;
