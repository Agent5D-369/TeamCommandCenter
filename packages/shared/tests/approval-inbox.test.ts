import { describe, expect, it } from "vitest";
import {
  approvalActionSchema,
  approvalProposalDetailSchema
} from "../src/approval-inbox";

describe("approval inbox schemas", () => {
  it("parses operator actions with optional clarification fields", () => {
    const action = approvalActionSchema.parse({
      proposalId: "proposal_1",
      action: "approve_item",
      itemId: "item_1"
    });

    expect(action.requiredFields).toEqual([]);
  });

  it("parses proposal detail with reviewed patches and receipts", () => {
    const proposal = approvalProposalDetailSchema.parse({
      proposalId: "proposal_1",
      interactionId: "interaction_1",
      queue: "Support",
      queueLabel: "Support Queue",
      status: "pending_review",
      sourceLabel: "Vault Inbox",
      sourceKind: "email",
      summary: "Create support task and reply guidance.",
      rationale: "Seeded for approval review.",
      suggestedOwner: "user_1",
      riskLevel: "low",
      riskScore: 0.2,
      createdAt: "2026-03-16T12:00:00.000Z",
      threadKey: "thread-1001",
      decisionSummary: null,
      clarificationPrompt: null,
      requiredFields: [],
      availableOwners: [
        {
          id: "user_1",
          fullName: "Demo Admin",
          email: "admin@example.com"
        }
      ],
      availableQueues: [
        {
          id: "queue_1",
          key: "Support",
          name: "Support Queue"
        }
      ],
      items: [
        {
          id: "item_1",
          state: "pending_review",
          targetType: "task",
          operation: "create",
          title: "Create follow-up task",
          description: "Track the export follow-up.",
          riskScore: 0.2,
          riskLevel: "low",
          originalPatch: {
            title: "Send export steps"
          },
          finalPatch: {
            title: "Send export steps",
            ownerUserId: "user_1"
          },
          editableFields: ["title", "ownerUserId"],
          rationaleSummary: "Low-risk operational follow-up.",
          confidence: 0.82,
          extractedEntities: [],
          riskFlags: [],
          receipts: [
            {
              id: "receipt_1",
              sourceExcerpt: "Need help exporting the onboarding checklist.",
              artifactLink: "demo/interaction_1/message.eml",
              sourceIdentifiersJson: {
                messageId: "message-1"
              },
              threadMetadataJson: {},
              messageMetadataJson: {}
            }
          ]
        }
      ],
      draftReply: null
    });

    expect(proposal.items[0]?.finalPatch.ownerUserId).toBe("user_1");
  });
});
