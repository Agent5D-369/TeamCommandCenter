import { describe, expect, it } from "vitest";
import proposalBakeoffFixture from "../../../fixtures/providers/proposal-bakeoff.json";
import { providerBakeoffCaseSchema, providerOutputSchema } from "../src";

describe("proposal engine schemas", () => {
  it("validates provider bake-off cases", () => {
    const testCase = providerBakeoffCaseSchema.parse(proposalBakeoffFixture[0]);
    expect(testCase.expectedCategories[0]).toBe("task_suggestion");
  });

  it("validates canonical provider output", () => {
    const output = providerOutputSchema.parse({
      summary: "Generated proposal summary",
      confidence: 0.81,
      rationaleSummary: "Structured rationale.",
      extractedEntities: [
        {
          type: "topic",
          value: "Onboarding exports",
          confidence: 0.75,
          role: "primary_topic"
        }
      ],
      proposalPatchSet: [
        {
          category: "task_suggestion",
          operation: "create",
          targetType: "task",
          targetId: null,
          title: "Follow up",
          description: "Create a follow-up task",
          patch: {
            title: "Send onboarding export steps"
          },
          confidence: 0.81,
          rationaleSummary: "A task is warranted from the request.",
          extractedEntities: [],
          riskScore: 0.22,
          riskFlags: [],
          receipts: [
            {
              interactionId: "interaction_1",
              artifactId: null,
              sourceExcerpt: "Please send the export steps.",
              sourceIdentifiersJson: {
                messageId: "message_1"
              },
              artifactLink: null,
              threadMetadataJson: {},
              messageMetadataJson: {}
            }
          ],
          generatedAt: new Date().toISOString()
        }
      ],
      receipts: [
        {
          interactionId: "interaction_1",
          artifactId: null,
          sourceExcerpt: "Please send the export steps.",
          sourceIdentifiersJson: {
            messageId: "message_1"
          },
          artifactLink: null,
          threadMetadataJson: {},
          messageMetadataJson: {}
        }
      ],
      draftReply: null,
      riskScore: 0.22,
      riskReasons: [],
      generatedAt: new Date().toISOString()
    });

    expect(output.proposalPatchSet[0]?.category).toBe("task_suggestion");
  });
});
