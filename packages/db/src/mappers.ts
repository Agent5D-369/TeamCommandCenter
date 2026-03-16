import type {
  AdminUser,
  Artifact,
  Decision,
  DraftReply,
  EventLog,
  FeatureFlag,
  Interaction,
  Mailbox,
  Membership,
  MemoryCard,
  ProcessingRun,
  Profile,
  Project,
  Proposal,
  ProposalItem,
  Queue,
  Receipt,
  Source,
  SystemSetting,
  Task,
  Tenant,
  TenantConfigVersion,
  UsageMeter,
  User
} from "@operator-inbox/shared";
import {
  adminUserSchema,
  artifactSchema,
  decisionSchema,
  draftReplySchema,
  eventLogSchema,
  featureFlagSchema,
  interactionSchema,
  mailboxSchema,
  membershipSchema,
  memoryCardSchema,
  processingRunSchema,
  profileSchema,
  projectSchema,
  proposalItemSchema,
  proposalSchema,
  queueSchema,
  receiptSchema,
  sourceSchema,
  systemSettingSchema,
  taskSchema,
  tenantConfigVersionSchema,
  tenantSchema,
  usageMeterSchema,
  userSchema
} from "@operator-inbox/shared";

export const mapTenant = (row: unknown): Tenant => tenantSchema.parse(row);
export const mapTenantConfigVersion = (row: unknown): TenantConfigVersion =>
  tenantConfigVersionSchema.parse(row);
export const mapFeatureFlag = (row: unknown): FeatureFlag => featureFlagSchema.parse(row);
export const mapUser = (row: unknown): User => userSchema.parse(row);
export const mapAdminUser = (row: unknown): AdminUser => adminUserSchema.parse(row);
export const mapMembership = (row: unknown): Membership => membershipSchema.parse(row);
export const mapQueue = (row: unknown): Queue => queueSchema.parse(row);
export const mapSource = (row: unknown): Source => sourceSchema.parse(row);
export const mapMailbox = (row: unknown): Mailbox => mailboxSchema.parse(row);
export const mapProfile = (row: unknown): Profile => profileSchema.parse(row);
export const mapProject = (row: unknown): Project => projectSchema.parse(row);
export const mapInteraction = (row: unknown): Interaction => interactionSchema.parse(row);
export const mapArtifact = (row: unknown): Artifact => artifactSchema.parse(row);
export const mapProposal = (row: unknown): Proposal => proposalSchema.parse(row);
export const mapProposalItem = (row: unknown): ProposalItem => proposalItemSchema.parse(row);
export const mapReceipt = (row: unknown): Receipt => receiptSchema.parse(row);
export const mapTask = (row: unknown): Task => taskSchema.parse(row);
export const mapDecision = (row: unknown): Decision => decisionSchema.parse(row);
export const mapDraftReply = (row: unknown): DraftReply => draftReplySchema.parse(row);
export const mapMemoryCard = (row: unknown): MemoryCard => memoryCardSchema.parse(row);
export const mapEventLog = (row: unknown): EventLog => eventLogSchema.parse(row);
export const mapSystemSetting = (row: unknown): SystemSetting => systemSettingSchema.parse(row);
export const mapProcessingRun = (row: unknown): ProcessingRun => processingRunSchema.parse(row);
export const mapUsageMeter = (row: unknown): UsageMeter => usageMeterSchema.parse(row);
