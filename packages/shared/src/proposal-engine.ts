import { z } from "zod";
import {
  artifactSchema,
  interactionSchema,
  memoryCardSchema,
  profileSchema,
  queueKeySchema,
  systemSettingSchema,
  tenantConfigVersionSchema
} from "./domain";
import { knowledgeBaseEntrySchema, tenantPreferencesSchema } from "./tenant-preferences";

export const proposalCategorySchema = z.enum([
  "task_suggestion",
  "follow_up_suggestion",
  "decision_suggestion",
  "profile_suggestion",
  "draft_reply_suggestion",
  "ignore_recommendation"
]);

export const extractedEntitySchema = z.object({
  type: z.enum(["person", "organization", "queue", "project", "date", "topic", "contact"]),
  value: z.string(),
  confidence: z.number().min(0).max(1),
  role: z.string().nullish()
});

export const riskFlagSchema = z.object({
  code: z.string(),
  reason: z.string(),
  severity: z.enum(["low", "medium", "high"])
});

export const providerReceiptSchema = z.object({
  interactionId: z.string().nullish(),
  artifactId: z.string().nullish(),
  sourceExcerpt: z.string().nullish(),
  sourceIdentifiersJson: z.record(z.string(), z.unknown()),
  artifactLink: z.string().nullish(),
  threadMetadataJson: z.record(z.string(), z.unknown()).default({}),
  messageMetadataJson: z.record(z.string(), z.unknown()).default({})
});

export const proposalPatchOperationSchema = z.object({
  category: proposalCategorySchema,
  operation: z.enum(["create", "update", "delete", "link", "unlink", "note"]),
  targetType: z.enum([
    "task",
    "decision",
    "profile",
    "draft_reply",
    "interaction",
    "system_setting"
  ]),
  targetId: z.string().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  patch: z.record(z.string(), z.unknown()),
  confidence: z.number().min(0).max(1),
  rationaleSummary: z.string(),
  extractedEntities: z.array(extractedEntitySchema),
  riskScore: z.number().min(0).max(1),
  riskFlags: z.array(riskFlagSchema),
  receipts: z.array(providerReceiptSchema).min(1),
  generatedAt: z.string().datetime()
});

export const providerDraftReplySchema = z.object({
  subject: z.string().nullish(),
  bodyText: z.string(),
  confidence: z.number().min(0).max(1),
  rationaleSummary: z.string(),
  riskFlags: z.array(riskFlagSchema),
  generatedAt: z.string().datetime(),
  copyOnlyMode: z.boolean().default(true)
});

export const providerInputSchema = z.object({
  interaction: interactionSchema,
  artifacts: z.array(artifactSchema),
  tenantPrefs: z.record(z.string(), z.unknown()),
  operatorPreferences: tenantPreferencesSchema.default({
    teamName: "Unknown team",
    defaultQueueMappings: {},
    urgencyRules: [],
    followUpDefaults: [],
    draftTonePreferences: [],
    draftVsFlagOnlyRules: [],
    approvalStrictness: "human_required_with_batching",
    timezone: "America/Guatemala",
    businessHours: {
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      startHour: 8,
      endHour: 18
    },
    teamOperatingCharter: null
  }),
  vaultContext: z.object({
    tenantConfigVersion: tenantConfigVersionSchema.nullish(),
    relevantProfiles: z.array(profileSchema),
    systemSettings: z.array(systemSettingSchema)
  }),
  knowledgeContext: z.object({
    memoryCards: z.array(memoryCardSchema),
    relatedInteractions: z.array(interactionSchema),
    knowledgeBaseEntries: z.array(knowledgeBaseEntrySchema).default([]),
    routingHints: z.array(
      z.object({
        channel: z.string(),
        defaultQueue: queueKeySchema
      })
    ).default([])
  })
});

export const providerOutputSchema = z.object({
  summary: z.string(),
  confidence: z.number().min(0).max(1),
  rationaleSummary: z.string(),
  extractedEntities: z.array(extractedEntitySchema),
  proposalPatchSet: z.array(proposalPatchOperationSchema),
  receipts: z.array(providerReceiptSchema),
  draftReply: providerDraftReplySchema.nullish(),
  riskScore: z.number().min(0).max(1),
  riskReasons: z.array(riskFlagSchema),
  generatedAt: z.string().datetime()
});

export const providerBakeoffCaseSchema = z.object({
  caseId: z.string(),
  description: z.string(),
  input: providerInputSchema,
  expectedCategories: z.array(proposalCategorySchema)
});

export type ProposalCategory = z.infer<typeof proposalCategorySchema>;
export type ExtractedEntity = z.infer<typeof extractedEntitySchema>;
export type RiskFlag = z.infer<typeof riskFlagSchema>;
export type ProviderReceipt = z.infer<typeof providerReceiptSchema>;
export type ProposalPatchOperation = z.infer<typeof proposalPatchOperationSchema>;
export type ProviderDraftReply = z.infer<typeof providerDraftReplySchema>;
export type ProposalProviderInput = z.infer<typeof providerInputSchema>;
export type ProposalProviderOutput = z.infer<typeof providerOutputSchema>;
export type ProviderBakeoffCase = z.infer<typeof providerBakeoffCaseSchema>;
