import { z } from "zod";
import {
  artifactKindSchema,
  proposalStateSchema,
  queueKeySchema,
  taskPrioritySchema,
  taskStatusSchema
} from "./domain";

export const sourceKindViewSchema = z.enum(["email", "telegram"]);

export const receiptChainSummarySchema = z.object({
  receiptId: z.string(),
  sourceExcerpt: z.string().nullish(),
  artifactLink: z.string().nullish(),
  sourceIdentifiersJson: z.record(z.string(), z.unknown())
});

export const vaultTaskViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  queueKey: queueKeySchema.nullish(),
  queueName: z.string().nullish(),
  ownerName: z.string().nullish(),
  ownerEmail: z.string().email().nullish(),
  dueAt: z.string().nullish(),
  sourceKind: sourceKindViewSchema.nullish(),
  sourceLabel: z.string().nullish(),
  projectName: z.string().nullish(),
  interactionId: z.string().nullish(),
  interactionSubject: z.string().nullish(),
  proposalItemId: z.string().nullish(),
  receiptChain: z.array(receiptChainSummarySchema)
});

export const vaultDecisionViewSchema = z.object({
  id: z.string(),
  wording: z.string(),
  confidence: z.number().min(0).max(1),
  createdAt: z.string(),
  queueKey: queueKeySchema.nullish(),
  queueName: z.string().nullish(),
  interactionId: z.string().nullish(),
  interactionSubject: z.string().nullish(),
  sourceKind: sourceKindViewSchema.nullish(),
  sourceLabel: z.string().nullish(),
  approvalState: proposalStateSchema.nullish(),
  proposalId: z.string().nullish(),
  approvedByName: z.string().nullish(),
  receipt: receiptChainSummarySchema.nullish()
});

export const vaultProfileListItemSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().email().nullish(),
  telegramHandle: z.string().nullish(),
  openTaskCount: z.number().int().nonnegative(),
  decisionCount: z.number().int().nonnegative(),
  interactionCount: z.number().int().nonnegative(),
  artifactCount: z.number().int().nonnegative(),
  memoryCardCount: z.number().int().nonnegative(),
  mergeSuggestionCount: z.number().int().nonnegative()
});

export const mergeSuggestionSchema = z.object({
  profileId: z.string(),
  displayName: z.string(),
  reason: z.string()
});

export const memoryCardViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  kind: z.enum(["operating_preference", "fact", "playbook", "sizzle"]),
  createdAt: z.string()
});

export const memoryCardStubSchema = z.object({
  title: z.string(),
  body: z.string(),
  kind: z.enum(["operating_preference", "fact", "playbook", "sizzle"]),
  status: z.literal("stub")
});

export const artifactViewSchema = z.object({
  id: z.string(),
  kind: artifactKindSchema,
  fileName: z.string().nullish(),
  storageKey: z.string().nullish(),
  sourceExcerpt: z.string().nullish()
});

export const interactionLinkViewSchema = z.object({
  id: z.string(),
  subject: z.string().nullish(),
  status: z.string(),
  queueName: z.string().nullish(),
  sourceKind: sourceKindViewSchema,
  sourceLabel: z.string(),
  occurredAt: z.string().nullish()
});

export const vaultProfileDetailSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().email().nullish(),
  telegramHandle: z.string().nullish(),
  phone: z.string().nullish(),
  notes: z.string().nullish(),
  interactions: z.array(interactionLinkViewSchema),
  openTasks: z.array(vaultTaskViewSchema),
  decisions: z.array(vaultDecisionViewSchema),
  artifacts: z.array(artifactViewSchema),
  memoryCards: z.array(memoryCardViewSchema),
  mergeSuggestions: z.array(mergeSuggestionSchema),
  memoryCardStub: memoryCardStubSchema.nullish()
});

export const vaultInteractionListItemSchema = z.object({
  id: z.string(),
  subject: z.string().nullish(),
  status: z.string(),
  queueName: z.string().nullish(),
  profileName: z.string().nullish(),
  sourceKind: sourceKindViewSchema,
  sourceLabel: z.string(),
  sourceReceivedAt: z.string().nullish(),
  artifactCount: z.number().int().nonnegative(),
  normalizedText: z.string().nullish()
});

export const vaultSearchResultSchema = z.object({
  kind: z.enum(["profile", "project", "interaction", "task", "decision", "artifact", "receipt"]),
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullish(),
  snippet: z.string().nullish(),
  href: z.string(),
  queueName: z.string().nullish(),
  restricted: z.boolean().default(false)
});

export const vaultSearchResponseSchema = z.object({
  query: z.string(),
  results: z.array(vaultSearchResultSchema)
});

export const personalVaultViewSchema = z.object({
  viewerName: z.string(),
  viewerEmail: z.string().email(),
  allowedQueues: z.array(queueKeySchema),
  assignedTasks: z.array(vaultTaskViewSchema),
  approvalInboxItems: z.array(
    z.object({
      proposalId: z.string(),
      summary: z.string(),
      queueKey: queueKeySchema,
      riskScore: z.number(),
      suggestedOwner: z.string().nullish(),
      href: z.string()
    })
  )
});

export type VaultTaskView = z.infer<typeof vaultTaskViewSchema>;
export type VaultDecisionView = z.infer<typeof vaultDecisionViewSchema>;
export type VaultProfileListItem = z.infer<typeof vaultProfileListItemSchema>;
export type VaultProfileDetail = z.infer<typeof vaultProfileDetailSchema>;
export type VaultInteractionListItem = z.infer<typeof vaultInteractionListItemSchema>;
export type VaultSearchResult = z.infer<typeof vaultSearchResultSchema>;
export type VaultSearchResponse = z.infer<typeof vaultSearchResponseSchema>;
export type PersonalVaultView = z.infer<typeof personalVaultViewSchema>;
export type MemoryCardStub = z.infer<typeof memoryCardStubSchema>;
