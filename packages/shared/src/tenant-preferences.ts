import { z } from "zod";
import { queueKeySchema } from "./domain";
import { approvalModeSchema } from "./onboarding";

export const kbEntryTypeSchema = z.enum([
  "sop_doc",
  "offering_description",
  "template",
  "do_rule",
  "dont_rule"
]);

export const kbEntryStatusSchema = z.enum(["active", "deprecated"]);

export const urgencyRuleSchema = z.object({
  label: z.string(),
  matchText: z.string(),
  routeToQueue: queueKeySchema.nullish(),
  priority: z.enum(["low", "medium", "high", "critical"])
});

export const followUpDefaultSchema = z.object({
  queueKey: queueKeySchema,
  defaultDueHours: z.number().int().positive(),
  requireOwnerAssignment: z.boolean()
});

export const tenantPreferencesSchema = z.object({
  teamName: z.string(),
  defaultQueueMappings: z.record(z.string(), queueKeySchema),
  urgencyRules: z.array(urgencyRuleSchema),
  followUpDefaults: z.array(followUpDefaultSchema),
  draftTonePreferences: z.array(z.string()),
  draftVsFlagOnlyRules: z.array(z.string()),
  approvalStrictness: approvalModeSchema,
  timezone: z.string(),
  businessHours: z.object({
    weekdays: z.array(z.string()),
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(0).max(23)
  }),
  teamOperatingCharter: z.string().nullish()
});

export const knowledgeBaseEntrySchema = z.object({
  id: z.string(),
  title: z.string(),
  type: kbEntryTypeSchema,
  status: kbEntryStatusSchema,
  summary: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  sourceUrl: z.string().url().nullish(),
  updatedAt: z.string()
});

export const knowledgeBaseStateSchema = z.object({
  entries: z.array(knowledgeBaseEntrySchema)
});

export type TenantPreferences = z.infer<typeof tenantPreferencesSchema>;
export type KnowledgeBaseEntry = z.infer<typeof knowledgeBaseEntrySchema>;
export type KnowledgeBaseState = z.infer<typeof knowledgeBaseStateSchema>;

export function createDefaultTenantPreferences(teamName: string, timezone = "America/Guatemala"): TenantPreferences {
  return {
    teamName,
    defaultQueueMappings: {
      email: "Ops",
      telegram_dm: "Ops",
      telegram_full_capture: "Ops",
      telegram_mention_only: "Leadership"
    },
    urgencyRules: [
      {
        label: "Customer escalation",
        matchText: "urgent",
        routeToQueue: "Support",
        priority: "high"
      },
      {
        label: "Leadership decision",
        matchText: "decision",
        routeToQueue: "Leadership",
        priority: "high"
      }
    ],
    followUpDefaults: [
      {
        queueKey: "Support",
        defaultDueHours: 24,
        requireOwnerAssignment: true
      },
      {
        queueKey: "Sales",
        defaultDueHours: 48,
        requireOwnerAssignment: true
      }
    ],
    draftTonePreferences: ["concise", "source-backed", "operator-calm"],
    draftVsFlagOnlyRules: [
      "Use draft replies only when a human could reasonably send the message after review.",
      "Use flag-only when the interaction requires a policy or leadership decision."
    ],
    approvalStrictness: "human_required_with_batching",
    timezone,
    businessHours: {
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      startHour: 8,
      endHour: 18
    },
    teamOperatingCharter:
      "Operate as a governed execution team. Prefer source-backed proposals, calm drafts, and explicit routing over speculative automation."
  };
}

export function createDefaultKnowledgeBase(teamName: string): KnowledgeBaseState {
  const now = new Date().toISOString();

  return {
    entries: [
      {
        id: "kb_sop_triage",
        title: `${teamName} triage SOP`,
        type: "sop_doc",
        status: "active",
        summary: "How the team triages new inbound work into the Approval Inbox.",
        content:
          "Capture inbound interactions, attach receipts, draft only source-backed follow-ups, and escalate unclear policy questions instead of guessing.",
        tags: ["triage", "approval-inbox", "ops"],
        sourceUrl: null,
        updatedAt: now
      },
      {
        id: "kb_template_followup",
        title: "Operational follow-up template",
        type: "template",
        status: "active",
        summary: "Default structure for concise copy-only follow-up drafts.",
        content:
          "Acknowledge receipt, confirm the specific next step, state any pending approval dependency, and avoid commitments that have not been approved.",
        tags: ["template", "draft", "follow-up"],
        sourceUrl: null,
        updatedAt: now
      }
    ]
  };
}
