import { z } from "zod";
import { queueKeySchema } from "./domain";

export const wizardStepSchema = z.enum([
  "tenant_basics",
  "queue_selection",
  "email_path",
  "telegram_setup",
  "owner_mapping",
  "approval_policy",
  "team_operating_charter",
  "finish"
]);

export const emailPathSelectionSchema = z.enum(["forwarding", "gmail_oauth_readonly"]);
export const approvalModeSchema = z.enum(["human_required", "human_required_with_batching"]);

export const queueStewardSchema = z.object({
  queueKey: queueKeySchema,
  stewardName: z.string(),
  stewardEmail: z.string().email().nullish()
});

export const ownerMappingSchema = z.object({
  defaultOwnerName: z.string(),
  defaultOwnerEmail: z.string().email(),
  queueOwnerOverrides: z.record(z.string(), z.string())
});

export const telegramSetupSchema = z.object({
  dmEnabled: z.boolean(),
  fullCaptureGroupEnabled: z.boolean(),
  mentionOnlyEnabled: z.boolean(),
  botUsernamePlaceholder: z.string(),
  allowedUsernames: z.array(z.string())
});

export const approvalPolicySchema = z.object({
  mode: approvalModeSchema,
  requireReceiptsForEveryItem: z.boolean(),
  allowDraftReplyCopyOnly: z.boolean(),
  enableRiskScoring: z.boolean(),
  enableNeedsClarification: z.boolean()
});

export const readyChecklistItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  ready: z.boolean(),
  detail: z.string()
});

export const onboardingInterviewStateSchema = z.object({
  status: z.enum(["not_started", "in_progress", "ready_for_go_live"]),
  currentStep: wizardStepSchema,
  completedSteps: z.array(wizardStepSchema),
  readinessChecklist: z.array(readyChecklistItemSchema),
  lastSavedAt: z.string()
});

export const opsAdminWizardStateSchema = z.object({
  tenantName: z.string(),
  tenantSlug: z.string(),
  defaultTimezone: z.string(),
  adminName: z.string(),
  adminEmail: z.string().email(),
  selectedQueues: z.array(queueKeySchema),
  queueStewards: z.array(queueStewardSchema),
  emailPathSelection: emailPathSelectionSchema,
  vaultInboxAddress: z.string().email(),
  vaultInboxRoute: z.string(),
  gmailStatusPlaceholder: z.enum(["not_configured", "pending"]).default("not_configured"),
  forwardingAddressConfirmed: z.boolean(),
  telegram: telegramSetupSchema,
  ownerMapping: ownerMappingSchema,
  approvalPolicy: approvalPolicySchema,
  teamOperatingCharter: z.string(),
  currentStep: wizardStepSchema,
  readyChecklist: z.array(readyChecklistItemSchema)
});

export type WizardStep = z.infer<typeof wizardStepSchema>;
export type OpsAdminWizardState = z.infer<typeof opsAdminWizardStateSchema>;
export type OnboardingInterviewState = z.infer<typeof onboardingInterviewStateSchema>;

export type TenantProvisioningInput = {
  tenantName: string;
  tenantSlug: string;
  adminName: string;
  adminEmail: string;
  defaultTimezone?: string;
  emailPathSelection?: z.infer<typeof emailPathSelectionSchema>;
};

export function generateVaultInboxAddress(tenantSlug: string) {
  return `vault+${tenantSlug}@vault.quicklaunch.local`;
}

export function generateVaultInboxRoute(tenantSlug: string) {
  return `vault/${tenantSlug}/inbox`;
}

export function createDefaultQueueStewards(adminName: string, adminEmail: string) {
  return queueKeySchema.options.map((queueKey) => ({
    queueKey,
    stewardName: adminName,
    stewardEmail: adminEmail
  }));
}

export function buildReadyChecklist(state: OpsAdminWizardState) {
  return [
    {
      id: "tenant-basics",
      label: "Tenant basics confirmed",
      ready: state.tenantName.length > 1 && state.tenantSlug.length > 1,
      detail: "Tenant name, slug, timezone, and admin identity are set."
    },
    {
      id: "queue-stewards",
      label: "Queue stewards mapped",
      ready: state.queueStewards.length >= state.selectedQueues.length,
      detail: "Each selected queue has an initial steward mapping."
    },
    {
      id: "email-path",
      label: "Email intake path chosen",
      ready:
        state.emailPathSelection === "gmail_oauth_readonly"
          ? state.gmailStatusPlaceholder === "pending"
          : state.forwardingAddressConfirmed,
      detail: "The tenant has a clear Phase 1 email intake path."
    },
    {
      id: "telegram-path",
      label: "Telegram placeholders reviewed",
      ready: state.telegram.botUsernamePlaceholder.length > 0,
      detail: "Telegram source placeholders and allowed-user expectations are recorded."
    },
    {
      id: "owner-mapping",
      label: "Default owner mapping set",
      ready: state.ownerMapping.defaultOwnerEmail.length > 3,
      detail: "The initial operator owner mapping exists for support handoff."
    },
    {
      id: "approval-policy",
      label: "Approval policy confirmed",
      ready:
        state.approvalPolicy.requireReceiptsForEveryItem &&
        state.approvalPolicy.allowDraftReplyCopyOnly,
      detail: "Approval-first rules are configured with safe defaults."
    },
    {
      id: "charter",
      label: "Team Operating Charter drafted",
      ready: state.teamOperatingCharter.trim().length > 40,
      detail: "Operators have a starting charter to reduce implementation drift."
    }
  ];
}

export function createDefaultWizardState(input: TenantProvisioningInput): OpsAdminWizardState {
  const defaultTimezone = input.defaultTimezone ?? "America/Guatemala";
  const emailPathSelection = input.emailPathSelection ?? "forwarding";

  const baseState: OpsAdminWizardState = {
    tenantName: input.tenantName,
    tenantSlug: input.tenantSlug,
    defaultTimezone,
    adminName: input.adminName,
    adminEmail: input.adminEmail,
    selectedQueues: [...queueKeySchema.options],
    queueStewards: createDefaultQueueStewards(input.adminName, input.adminEmail),
    emailPathSelection,
    vaultInboxAddress: generateVaultInboxAddress(input.tenantSlug),
    vaultInboxRoute: generateVaultInboxRoute(input.tenantSlug),
    gmailStatusPlaceholder:
      emailPathSelection === "gmail_oauth_readonly" ? "pending" : "not_configured",
    forwardingAddressConfirmed: emailPathSelection === "forwarding",
    telegram: {
      dmEnabled: true,
      fullCaptureGroupEnabled: false,
      mentionOnlyEnabled: true,
      botUsernamePlaceholder: `@${input.tenantSlug.replace(/-/g, "_")}_ops_bot`,
      allowedUsernames: []
    },
    ownerMapping: {
      defaultOwnerName: input.adminName,
      defaultOwnerEmail: input.adminEmail,
      queueOwnerOverrides: {}
    },
    approvalPolicy: {
      mode: "human_required_with_batching",
      requireReceiptsForEveryItem: true,
      allowDraftReplyCopyOnly: true,
      enableRiskScoring: true,
      enableNeedsClarification: true
    },
    teamOperatingCharter:
      "Operate as a governed execution team. Every material change must be source-backed, reviewable, and approved before Vault writes occur.",
    currentStep: "tenant_basics",
    readyChecklist: []
  };

  return {
    ...baseState,
    readyChecklist: buildReadyChecklist(baseState)
  };
}

export function createOnboardingInterviewState(
  wizardState: OpsAdminWizardState
): OnboardingInterviewState {
  return {
    status: "in_progress",
    currentStep: wizardState.currentStep,
    completedSteps: [],
    readinessChecklist: buildReadyChecklist(wizardState),
    lastSavedAt: new Date().toISOString()
  };
}
