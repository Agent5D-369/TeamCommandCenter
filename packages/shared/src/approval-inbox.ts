import { z } from "zod";
import { draftReplySchema, proposalStateSchema, queueKeySchema } from "./domain";

export const approvalRiskLevelSchema = z.enum(["low", "medium", "high"]);

export const approvalInboxListItemSchema = z.object({
  proposalId: z.string(),
  interactionId: z.string(),
  queue: queueKeySchema,
  sourceLabel: z.string(),
  sourceKind: z.enum(["email", "telegram"]),
  status: proposalStateSchema,
  suggestedOwner: z.string().nullish(),
  riskLevel: approvalRiskLevelSchema,
  riskScore: z.number().min(0).max(1),
  createdAt: z.string(),
  summary: z.string(),
  itemCount: z.number().int().nonnegative(),
  threadKey: z.string().nullish()
});

export const approvalItemDiffFieldSchema = z.object({
  field: z.string(),
  original: z.unknown(),
  final: z.unknown()
});

export const approvalReceiptSummarySchema = z.object({
  id: z.string(),
  sourceExcerpt: z.string().nullish(),
  artifactLink: z.string().nullish(),
  sourceIdentifiersJson: z.record(z.string(), z.unknown()),
  threadMetadataJson: z.record(z.string(), z.unknown()),
  messageMetadataJson: z.record(z.string(), z.unknown())
});

export const approvalProposalItemSchema = z.object({
  id: z.string(),
  state: proposalStateSchema,
  targetType: z.string(),
  operation: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  riskScore: z.number().min(0).max(1),
  riskLevel: approvalRiskLevelSchema,
  originalPatch: z.record(z.string(), z.unknown()),
  finalPatch: z.record(z.string(), z.unknown()),
  editableFields: z.array(z.string()),
  rationaleSummary: z.string().nullish(),
  confidence: z.number().min(0).max(1).nullish(),
  extractedEntities: z.array(z.record(z.string(), z.unknown())),
  riskFlags: z.array(z.record(z.string(), z.unknown())),
  receipts: z.array(approvalReceiptSummarySchema)
});

export const approvalProposalDetailSchema = z.object({
  proposalId: z.string(),
  interactionId: z.string(),
  queue: queueKeySchema,
  queueLabel: z.string(),
  status: proposalStateSchema,
  sourceLabel: z.string(),
  sourceKind: z.enum(["email", "telegram"]),
  summary: z.string(),
  rationale: z.string().nullish(),
  suggestedOwner: z.string().nullish(),
  riskLevel: approvalRiskLevelSchema,
  riskScore: z.number().min(0).max(1),
  createdAt: z.string(),
  threadKey: z.string().nullish(),
  decisionSummary: z.string().nullish(),
  clarificationPrompt: z.string().nullish(),
  requiredFields: z.array(z.string()),
  availableOwners: z.array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string().email()
    })
  ),
  availableQueues: z.array(
    z.object({
      id: z.string(),
      key: queueKeySchema,
      name: z.string()
    })
  ),
  items: z.array(approvalProposalItemSchema),
  draftReply: draftReplySchema.nullish()
});

export const approvalItemEditSchema = z.object({
  proposalId: z.string(),
  itemId: z.string(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  ownerUserId: z.string().nullish(),
  dueAt: z.string().nullish(),
  queueId: z.string().nullish(),
  wording: z.string().nullish(),
  displayName: z.string().nullish(),
  email: z.string().email().nullish(),
  telegramHandle: z.string().nullish(),
  phone: z.string().nullish(),
  notes: z.string().nullish(),
  bodyText: z.string().nullish(),
  subject: z.string().nullish()
});

export const approvalActionSchema = z.object({
  proposalId: z.string(),
  action: z.enum([
    "approve_all",
    "approve_item",
    "edit_item",
    "reject_item",
    "reject_proposal",
    "needs_clarification",
    "batch_low_risk_thread",
    "batch_except_profile_updates",
    "assign_owner_and_approve"
  ]),
  itemId: z.string().nullish(),
  actorUserId: z.string().nullish(),
  actorName: z.string().nullish(),
  clarificationPrompt: z.string().nullish(),
  requiredFields: z.array(z.string()).default([]),
  decisionSummary: z.string().nullish(),
  assignOwnerUserId: z.string().nullish(),
  edit: approvalItemEditSchema.nullish()
});

export const approvalActionResultSchema = z.object({
  ok: z.boolean(),
  proposalId: z.string(),
  proposalState: proposalStateSchema,
  changedItemIds: z.array(z.string()),
  createdRecords: z.array(z.object({
    type: z.string(),
    id: z.string()
  })),
  message: z.string()
});

export type ApprovalRiskLevel = z.infer<typeof approvalRiskLevelSchema>;
export type ApprovalInboxListItem = z.infer<typeof approvalInboxListItemSchema>;
export type ApprovalProposalItem = z.infer<typeof approvalProposalItemSchema>;
export type ApprovalProposalDetail = z.infer<typeof approvalProposalDetailSchema>;
export type ApprovalItemEdit = z.infer<typeof approvalItemEditSchema>;
export type ApprovalAction = z.infer<typeof approvalActionSchema>;
export type ApprovalActionResult = z.infer<typeof approvalActionResultSchema>;
