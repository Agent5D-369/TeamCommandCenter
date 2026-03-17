export * from "./client";
export * from "./mappers";
export * from "./repositories/event-log-repository";
export * from "./repositories/artifact-repository";
export * from "./repositories/approval-inbox-repository";
export * from "./repositories/draft-reply-repository";
export * from "./repositories/feature-flag-repository";
export * from "./repositories/interaction-repository";
export * from "./repositories/mailbox-repository";
export * from "./repositories/processing-run-repository";
export * from "./repositories/profile-repository";
export * from "./repositories/proposal-repository";
export * from "./repositories/source-repository";
export * from "./repositories/system-setting-repository";
export * from "./repositories/tenant-config-version-repository";
export * from "./repositories/usage-meter-repository";
export * from "./services/governed-change-pipeline";
export * from "./services/approval-inbox/approval-inbox-service";
export * from "./services/admin-preferences-service";
export * from "./services/calibration-harness-service";
export * from "./services/demo-bootstrap-service";
export {
  createChannelAdapterRegistry
} from "./services/channel-adapters/channel-adapter-registry";
export type {
  ChannelAdapter as GenericChannelAdapter,
  ChannelAdapterNormalizationResult
} from "./services/channel-adapters/channel-adapter";
export {
  createVaultInboxChannelAdapter,
  createGmailOauthReadonlyChannelAdapter
} from "./services/channel-adapters/email-channel-adapters";
export {
  createMeetingsChannelAdapter,
  createMicrosoft365InboxChannelAdapter,
  createOpenClawChannelAdapter,
  createSlackChannelAdapter,
  createWhatsAppChannelAdapter
} from "./services/channel-adapters/future-channel-adapters";
export {
  createTelegramChannelAdapter as createPortalTelegramChannelAdapter
} from "./services/channel-adapters/telegram-channel-adapter";
export * from "./services/observability-service";
export * from "./services/mail-intake/email-ingestion-service";
export * from "./services/mail-intake/gmail-readonly-provider";
export * from "./services/mail-intake/mail-provider";
export * from "./services/mail-intake/vault-inbox-provider";
export * from "./services/ops-admin-wizard";
export * from "./services/proposal-quality-telemetry-service";
export * from "./services/proposal-engine/bakeoff-harness";
export * from "./services/proposal-engine/mock-provider";
export * from "./services/proposal-engine/openai-provider";
export * from "./services/proposal-engine/provider-factory";
export * from "./services/proposal-engine/provider-gateway";
export * from "./services/proposal-engine/proposal-engine-service";
export * from "./services/rollout-controls-service";
export * from "./services/tenant-provisioning";
export * from "./services/telegram-portal/channel-adapter";
export * from "./services/telegram-portal/telegram-admin-service";
export * from "./services/telegram-portal/telegram-channel-adapter";
export * from "./services/telegram-portal/telegram-ingestion-service";
export * from "./services/vault/vault-service";
