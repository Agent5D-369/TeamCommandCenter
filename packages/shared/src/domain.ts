import { z } from "zod";

export const releaseChannelSchema = z.enum(["alpha", "stable"]);
export const tenantStatusSchema = z.enum(["active", "suspended", "archived"]);
export const configRolloutStatusSchema = z.enum([
  "draft",
  "candidate",
  "active",
  "rolled_back",
  "archived"
]);
export const featureFlagTypeSchema = z.enum(["boolean", "kill_switch", "ops_preview"]);
export const membershipRoleSchema = z.enum(["admin", "operator", "reviewer", "viewer"]);
export const queueKeySchema = z.enum(["Support", "Sales", "Ops", "Leadership"]);
export const queueVisibilitySchema = z.enum(["standard", "restricted"]);
export const sourceKindSchema = z.enum(["email", "telegram"]);
export const sourceModeSchema = z.enum([
  "vault_inbox_forwarding",
  "gmail_readonly",
  "telegram_dm",
  "telegram_full_capture",
  "telegram_mention_only"
]);
export const sourceStatusSchema = z.enum(["active", "paused", "error", "disabled"]);
export const mailboxTypeSchema = z.enum(["shared", "team", "vault_inbox"]);
export const gmailOauthReadonlyStatusSchema = z.enum([
  "not_configured",
  "pending",
  "connected",
  "error",
  "revoked"
]);
export const userStatusSchema = z.enum(["active", "invited", "disabled"]);
export const projectStatusSchema = z.enum(["active", "archived"]);
export const interactionStatusSchema = z.enum([
  "captured",
  "proposed",
  "approved",
  "rejected",
  "needs_clarification",
  "archived"
]);
export const interactionDirectionSchema = z.enum(["inbound", "internal"]);
export const artifactKindSchema = z.enum([
  "raw_email",
  "email_attachment",
  "telegram_message",
  "telegram_attachment",
  "transcript_placeholder",
  "receipt_export"
]);
export const artifactStatusSchema = z.enum(["available", "pending_transcript", "deleted"]);
export const proposalStateSchema = z.enum([
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "needs_clarification",
  "superseded"
]);
export const proposalItemOperationSchema = z.enum([
  "create",
  "update",
  "delete",
  "link",
  "unlink",
  "note"
]);
export const proposalTargetTypeSchema = z.enum([
  "tenant_config",
  "feature_flag",
  "queue",
  "source",
  "mailbox",
  "profile",
  "project",
  "interaction",
  "artifact",
  "proposal",
  "task",
  "decision",
  "draft_reply",
  "memory_card",
  "system_setting"
]);
export const taskStatusSchema = z.enum([
  "open",
  "in_progress",
  "blocked",
  "completed",
  "canceled"
]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "critical"]);
export const decisionKindSchema = z.enum(["accept", "reject", "clarify", "route", "note"]);
export const draftReplyStateSchema = z.enum([
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "needs_clarification"
]);
export const memoryCardStatusSchema = z.enum(["active", "archived"]);
export const memoryCardKindSchema = z.enum([
  "operating_preference",
  "fact",
  "playbook",
  "sizzle"
]);
export const eventActorTypeSchema = z.enum(["system", "user", "provider"]);
export const systemSettingScopeSchema = z.enum(["system", "tenant"]);
export const processingRunTypeSchema = z.enum([
  "ingest",
  "normalize",
  "proposal_generate",
  "approval_apply",
  "reprocess",
  "retry",
  "seed"
]);
export const processingRunStatusSchema = z.enum([
  "queued",
  "running",
  "succeeded",
  "failed",
  "canceled",
  "idempotent_skip"
]);
export const usageMetricKeySchema = z.enum([
  "interactions_ingested",
  "interactions_processed",
  "proposals_generated",
  "proposal_items_generated",
  "approvals_completed",
  "artifacts_stored",
  "emails_ingested",
  "telegram_messages_processed",
  "model_tokens",
  "model_requests"
]);

const timestampSchema = z.coerce.date();
const nullableTimestampSchema = timestampSchema.nullish();

const tenantScopedBaseSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  deletedAt: nullableTimestampSchema
});

export const tenantSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: tenantStatusSchema,
  releaseChannel: releaseChannelSchema,
  defaultTimezone: z.string(),
  currentConfigVersionId: z.string().nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export const tenantConfigVersionSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  version: z.number().int().positive(),
  schemaVersion: z.number().int().positive(),
  releaseChannel: releaseChannelSchema,
  rolloutStatus: configRolloutStatusSchema,
  configJson: z.record(z.string(), z.unknown()),
  notes: z.string().nullish(),
  createdByUserId: z.string().nullish(),
  activatedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export const featureFlagSchema = tenantScopedBaseSchema.extend({
  key: z.string(),
  type: featureFlagTypeSchema,
  enabled: z.boolean(),
  description: z.string().nullish(),
  releaseChannel: releaseChannelSchema.nullish(),
  configJson: z.record(z.string(), z.unknown())
});

export const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  status: userStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  deletedAt: nullableTimestampSchema
});

export const adminUserSchema = tenantScopedBaseSchema.extend({
  userId: z.string(),
  title: z.string().nullish(),
  isPrimary: z.boolean()
});

export const membershipSchema = tenantScopedBaseSchema.extend({
  userId: z.string(),
  role: membershipRoleSchema,
  queueScopeJson: z.record(z.string(), z.unknown())
});

export const queueSchema = tenantScopedBaseSchema.extend({
  key: queueKeySchema,
  name: z.string(),
  description: z.string().nullish(),
  visibility: queueVisibilitySchema
});

export const sourceSchema = tenantScopedBaseSchema.extend({
  queueId: z.string().nullish(),
  kind: sourceKindSchema,
  mode: sourceModeSchema,
  status: sourceStatusSchema,
  displayName: z.string(),
  allowedUserIdsJson: z.array(z.string()),
  configJson: z.record(z.string(), z.unknown())
});

export const mailboxSchema = tenantScopedBaseSchema.extend({
  sourceId: z.string().nullish(),
  queueId: z.string().nullish(),
  name: z.string(),
  emailAddress: z.string().email(),
  mailboxType: mailboxTypeSchema,
  vaultInboxRoute: z.string(),
  gmailOauthReadonlyStatus: gmailOauthReadonlyStatusSchema,
  routingRulesJson: z.record(z.string(), z.unknown()),
  captureRulesJson: z.record(z.string(), z.unknown()),
  isDefault: z.boolean()
});

export const profileSchema = tenantScopedBaseSchema.extend({
  displayName: z.string(),
  email: z.string().email().nullish(),
  telegramHandle: z.string().nullish(),
  phone: z.string().nullish(),
  notes: z.string().nullish(),
  metadataJson: z.record(z.string(), z.unknown())
});

export const projectSchema = tenantScopedBaseSchema.extend({
  queueId: z.string().nullish(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullish(),
  status: projectStatusSchema,
  metadataJson: z.record(z.string(), z.unknown())
});

export const interactionSchema = tenantScopedBaseSchema.extend({
  sourceId: z.string(),
  mailboxId: z.string().nullish(),
  queueId: z.string().nullish(),
  projectId: z.string().nullish(),
  profileId: z.string().nullish(),
  inboundEventKey: z.string(),
  idempotencyKey: z.string(),
  direction: interactionDirectionSchema,
  status: interactionStatusSchema,
  externalThreadId: z.string().nullish(),
  externalMessageId: z.string().nullish(),
  sourceThreadKey: z.string().nullish(),
  subject: z.string().nullish(),
  normalizedText: z.string().nullish(),
  summary: z.string().nullish(),
  sourceReceivedAt: nullableTimestampSchema,
  occurredAt: nullableTimestampSchema,
  sourceIdentifiersJson: z.record(z.string(), z.unknown()),
  metadataJson: z.record(z.string(), z.unknown())
});

export const artifactSchema = tenantScopedBaseSchema.extend({
  interactionId: z.string().nullish(),
  sourceId: z.string().nullish(),
  mailboxId: z.string().nullish(),
  kind: artifactKindSchema,
  status: artifactStatusSchema,
  storageKey: z.string().nullish(),
  publicUrl: z.string().nullish(),
  contentType: z.string().nullish(),
  fileName: z.string().nullish(),
  sizeBytes: z.number().int().nullish(),
  sha256: z.string().nullish(),
  sourceExcerpt: z.string().nullish(),
  transcriptText: z.string().nullish(),
  metadataJson: z.record(z.string(), z.unknown())
});

export const proposalSchema = tenantScopedBaseSchema.extend({
  interactionId: z.string(),
  originRunId: z.string().nullish(),
  state: proposalStateSchema,
  summary: z.string(),
  rationale: z.string().nullish(),
  patchSetJson: z.record(z.string(), z.unknown()),
  riskScore: z.number(),
  qualityScore: z.number(),
  providerKey: z.string().nullish(),
  modelKey: z.string().nullish(),
  reviewedByUserId: z.string().nullish(),
  reviewedAt: nullableTimestampSchema,
  decisionSummary: z.string().nullish()
});

export const proposalItemSchema = tenantScopedBaseSchema.extend({
  proposalId: z.string(),
  operation: proposalItemOperationSchema,
  targetType: proposalTargetTypeSchema,
  targetId: z.string().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  patchJson: z.record(z.string(), z.unknown()),
  state: proposalStateSchema,
  riskScore: z.number(),
  qualityScore: z.number()
});

export const receiptSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  proposalItemId: z.string(),
  interactionId: z.string().nullish(),
  artifactId: z.string().nullish(),
  sourceExcerpt: z.string().nullish(),
  sourceIdentifiersJson: z.record(z.string(), z.unknown()),
  artifactLink: z.string().nullish(),
  threadMetadataJson: z.record(z.string(), z.unknown()),
  messageMetadataJson: z.record(z.string(), z.unknown()),
  createdAt: timestampSchema
});

export const taskSchema = tenantScopedBaseSchema.extend({
  queueId: z.string().nullish(),
  projectId: z.string().nullish(),
  ownerUserId: z.string().nullish(),
  interactionId: z.string().nullish(),
  proposalItemId: z.string().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueAt: nullableTimestampSchema,
  completedAt: nullableTimestampSchema
});

export const decisionSchema = tenantScopedBaseSchema.extend({
  interactionId: z.string().nullish(),
  receiptId: z.string().nullish(),
  proposalId: z.string().nullish(),
  proposalItemId: z.string().nullish(),
  createdByUserId: z.string().nullish(),
  kind: decisionKindSchema,
  wording: z.string(),
  confidence: z.number().min(0).max(1)
});

export const draftReplySchema = tenantScopedBaseSchema.extend({
  interactionId: z.string(),
  proposalId: z.string().nullish(),
  createdByUserId: z.string().nullish(),
  approvedByUserId: z.string().nullish(),
  approvalState: draftReplyStateSchema,
  subject: z.string().nullish(),
  bodyText: z.string(),
  copyOnlyMode: z.boolean(),
  approvedAt: nullableTimestampSchema
});

export const memoryCardSchema = tenantScopedBaseSchema.extend({
  sourceInteractionId: z.string().nullish(),
  createdByUserId: z.string().nullish(),
  title: z.string(),
  body: z.string(),
  kind: memoryCardKindSchema,
  status: memoryCardStatusSchema,
  curatedOnly: z.boolean()
});

export const eventLogSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  eventType: z.string(),
  actorType: eventActorTypeSchema,
  actorUserId: z.string().nullish(),
  payloadJson: z.record(z.string(), z.unknown()),
  occurredAt: timestampSchema,
  createdAt: timestampSchema
});

export const systemSettingSchema = z.object({
  id: z.string(),
  tenantId: z.string().nullish(),
  scope: systemSettingScopeSchema,
  key: z.string(),
  valueJson: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]),
  description: z.string().nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  deletedAt: nullableTimestampSchema
});

export const processingRunSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  sourceId: z.string().nullish(),
  mailboxId: z.string().nullish(),
  interactionId: z.string().nullish(),
  proposalId: z.string().nullish(),
  runType: processingRunTypeSchema,
  status: processingRunStatusSchema,
  idempotencyKey: z.string(),
  attempt: z.number().int().positive(),
  errorCode: z.string().nullish(),
  errorMessage: z.string().nullish(),
  inputJson: z.record(z.string(), z.unknown()),
  outputJson: z.record(z.string(), z.unknown()),
  startedAt: nullableTimestampSchema,
  finishedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export const usageMeterSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  metricKey: usageMetricKeySchema,
  periodStart: timestampSchema,
  periodEnd: timestampSchema,
  counter: z.bigint(),
  unit: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export type ReleaseChannel = z.infer<typeof releaseChannelSchema>;
export type QueueName = z.infer<typeof queueKeySchema>;
export type ProposalState = z.infer<typeof proposalStateSchema>;
export type Tenant = z.infer<typeof tenantSchema>;
export type TenantConfigVersion = z.infer<typeof tenantConfigVersionSchema>;
export type FeatureFlag = z.infer<typeof featureFlagSchema>;
export type AdminUser = z.infer<typeof adminUserSchema>;
export type User = z.infer<typeof userSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type Queue = z.infer<typeof queueSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Mailbox = z.infer<typeof mailboxSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Interaction = z.infer<typeof interactionSchema>;
export type Artifact = z.infer<typeof artifactSchema>;
export type Proposal = z.infer<typeof proposalSchema>;
export type ProposalItem = z.infer<typeof proposalItemSchema>;
export type Receipt = z.infer<typeof receiptSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type DraftReply = z.infer<typeof draftReplySchema>;
export type MemoryCard = z.infer<typeof memoryCardSchema>;
export type EventLog = z.infer<typeof eventLogSchema>;
export type SystemSetting = z.infer<typeof systemSettingSchema>;
export type ProcessingRun = z.infer<typeof processingRunSchema>;
export type UsageMeter = z.infer<typeof usageMeterSchema>;

export const dashboardQueues = queueKeySchema.options;
export const proposalStates = proposalStateSchema.options;
