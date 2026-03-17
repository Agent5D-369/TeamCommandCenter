import type { ProviderGateway } from "./provider-gateway";
import {
  providerOutputSchema,
  type QueueName,
  type ProposalProviderInput,
  type ProposalProviderOutput
} from "@operator-inbox/shared";

function inferCategoryFromInteraction(input: ProposalProviderInput) {
  const text = `${input.interaction.subject ?? ""} ${input.interaction.normalizedText ?? ""}`.toLowerCase();

  if (text.includes("update") || text.includes("contact")) {
    return "profile_suggestion" as const;
  }

  if (text.includes("decision") || text.includes("approve") || text.includes("exception")) {
    return "decision_suggestion" as const;
  }

  if (text.includes("reply") || text.includes("respond")) {
    return "draft_reply_suggestion" as const;
  }

  if (text.includes("ignore") || text.includes("fyi")) {
    return "ignore_recommendation" as const;
  }

  return "task_suggestion" as const;
}

function inferQueueKey(input: ProposalProviderInput): QueueName | null {
  const explicitQueue = input.interaction.metadataJson.routeQueueKey;

  if (
    explicitQueue === "Support" ||
    explicitQueue === "Sales" ||
    explicitQueue === "Ops" ||
    explicitQueue === "Leadership"
  ) {
    return explicitQueue;
  }

  return input.knowledgeContext.routingHints[0]?.defaultQueue ?? null;
}

function inferOwnerHint(queueKey: QueueName | null) {
  switch (queueKey) {
    case "Support":
      return "support_steward";
    case "Sales":
      return "sales_steward";
    case "Ops":
      return "ops_steward";
    case "Leadership":
      return "leadership_steward";
    default:
      return null;
  }
}

function inferDueAt(input: ProposalProviderInput) {
  const text = `${input.interaction.subject ?? ""} ${input.interaction.normalizedText ?? ""}`.toLowerCase();
  const occurredAt = input.interaction.occurredAt ?? input.interaction.sourceReceivedAt ?? null;

  if (!occurredAt) {
    return null;
  }

  const explicitDateMatch = text.match(/\bby (\d{4}-\d{2}-\d{2})\b/);

  if (explicitDateMatch?.[1]) {
    return new Date(`${explicitDateMatch[1]}T00:00:00.000Z`).toISOString();
  }

  const dueAt = new Date(occurredAt);

  if (text.includes("tomorrow")) {
    dueAt.setUTCDate(dueAt.getUTCDate() + 1);
    return dueAt.toISOString();
  }

  if (text.includes("next week")) {
    dueAt.setUTCDate(dueAt.getUTCDate() + 7);
    return dueAt.toISOString();
  }

  return null;
}

export function createMockProposalProvider(): ProviderGateway {
  return {
    key: "mock-openai-compatible",
    modelKey: "mock-governed-v1",
    async generateProposal(input: ProposalProviderInput): Promise<ProposalProviderOutput> {
      const category = inferCategoryFromInteraction(input);
      const queueKey = inferQueueKey(input);
      const ownerHint = inferOwnerHint(queueKey);
      const dueAt = inferDueAt(input);
      const generatedAt = new Date().toISOString();
      const excerpt = input.interaction.normalizedText?.slice(0, 200) ?? input.interaction.subject ?? "";
      const riskReasons =
        category === "decision_suggestion"
          ? [
              {
                code: "leadership_impact",
                reason: "This interaction requests an organizational decision.",
                severity: "medium" as const
              }
            ]
          : [];

      return providerOutputSchema.parse({
        summary:
          input.interaction.summary ??
          `Proposal generated for ${input.interaction.subject ?? "interaction"} for ${input.operatorPreferences.teamName}.`,
        confidence: 0.78,
        rationaleSummary: `Mock provider synthesized a governed patch set using ${input.operatorPreferences.approvalStrictness} approval rules and ${input.knowledgeContext.knowledgeBaseEntries.length} KB reference(s).`,
        extractedEntities: [
          {
            type: "person",
            value: input.interaction.profileId ?? "unknown-profile",
            confidence: 0.64,
            role: "sender_profile"
          }
        ],
        proposalPatchSet: [
          {
            category,
            operation: category === "profile_suggestion" ? "update" : "create",
            targetType:
              category === "profile_suggestion"
                ? "profile"
                : category === "draft_reply_suggestion"
                  ? "draft_reply"
                  : category === "decision_suggestion"
                    ? "decision"
                    : category === "ignore_recommendation"
                      ? "interaction"
                      : "task",
            targetId: category === "profile_suggestion" ? input.interaction.profileId ?? null : null,
            title:
              category === "ignore_recommendation"
                ? "Recommend no action"
                : `Generated ${category.replace(/_/g, " ")}`,
            description: input.interaction.subject ?? "Generated from inbound interaction",
            patch:
              category === "draft_reply_suggestion"
                ? {
                    subject: `Re: ${input.interaction.subject ?? "Follow-up"}`,
                    bodyText: `Draft a ${input.operatorPreferences.draftTonePreferences.join(", ") || "reviewable"} response for approval.`
                  }
                : category === "ignore_recommendation"
                  ? {
                      recommendation: "ignore",
                      reason: "Low-signal informational input."
                    }
                  : {
                      title: input.interaction.subject ?? "Follow up",
                      sourceInteractionId: input.interaction.id,
                      queueKey,
                      ownerHint,
                      dueAt
                    },
            confidence: 0.78,
            rationaleSummary: "Mock provider mapped the interaction into the nearest governed patch category.",
            extractedEntities: [
              {
                type: "topic",
                value: input.interaction.subject ?? "unknown-topic",
                confidence: 0.7,
                role: "primary_topic"
              }
            ],
            riskScore: riskReasons.length > 0 ? 0.62 : 0.28,
            riskFlags: riskReasons,
            receipts: [
              {
                interactionId: input.interaction.id,
                artifactId: input.artifacts[0]?.id ?? null,
                sourceExcerpt: excerpt,
                sourceIdentifiersJson: input.interaction.sourceIdentifiersJson,
                artifactLink: input.artifacts[0]?.storageKey ?? null,
                threadMetadataJson: {
                  sourceThreadKey: input.interaction.sourceThreadKey ?? null
                },
                messageMetadataJson: {
                  externalMessageId: input.interaction.externalMessageId ?? null
                }
              }
            ],
            generatedAt
          }
        ],
        receipts: [
          {
            interactionId: input.interaction.id,
            artifactId: input.artifacts[0]?.id ?? null,
            sourceExcerpt: excerpt,
            sourceIdentifiersJson: input.interaction.sourceIdentifiersJson,
            artifactLink: input.artifacts[0]?.storageKey ?? null,
            threadMetadataJson: {
              sourceThreadKey: input.interaction.sourceThreadKey ?? null
            },
            messageMetadataJson: {
              externalMessageId: input.interaction.externalMessageId ?? null
            }
          }
        ],
        draftReply:
          category === "draft_reply_suggestion"
            ? {
                subject: `Re: ${input.interaction.subject ?? "Follow-up"}`,
                bodyText:
                  `Copy-only draft reply suggestion in ${input.operatorPreferences.draftTonePreferences.join(", ") || "neutral"} tone. Human approval is required before any outbound use.`,
                confidence: 0.73,
                rationaleSummary: "Mock provider suggested a copy-only draft reply for approval.",
                riskFlags: [],
                generatedAt,
                copyOnlyMode: true
              }
            : null,
        riskScore: riskReasons.length > 0 ? 0.62 : 0.28,
        riskReasons,
        generatedAt
      });
    }
  };
}
