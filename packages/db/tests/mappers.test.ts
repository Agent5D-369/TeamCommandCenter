import { describe, expect, it } from "vitest";
import {
  mapInteraction,
  mapProposal,
  mapReceipt
} from "../src/mappers";
import { describeGovernedChangePipeline } from "../src/services/governed-change-pipeline";

describe("db mappers", () => {
  it("maps interaction records into validated domain objects", () => {
    const interaction = mapInteraction({
      id: "interaction_1",
      tenantId: "tenant_1",
      sourceId: "source_1",
      mailboxId: "mailbox_1",
      queueId: "queue_1",
      projectId: "project_1",
      profileId: "profile_1",
      inboundEventKey: "email:thread-1:message-1",
      idempotencyKey: "ingest:thread-1:message-1",
      direction: "inbound",
      status: "captured",
      externalThreadId: "thread-1",
      externalMessageId: "message-1",
      sourceThreadKey: "thread-1",
      subject: "Subject",
      normalizedText: "Normalized body",
      summary: "Summary",
      sourceReceivedAt: new Date(),
      occurredAt: new Date(),
      sourceIdentifiersJson: {
        threadId: "thread-1"
      },
      metadataJson: {},
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });

    expect(interaction.inboundEventKey).toBe("email:thread-1:message-1");
    expect(interaction.status).toBe("captured");
  });

  it("maps proposal and receipt records into governed domain objects", () => {
    const proposal = mapProposal({
      id: "proposal_1",
      tenantId: "tenant_1",
      interactionId: "interaction_1",
      originRunId: "run_1",
      state: "pending_review",
      summary: "Generated patch set",
      rationale: "Source-backed",
      patchSetJson: {
        seeded: true
      },
      riskScore: 0.4,
      qualityScore: 0.8,
      providerKey: "mock",
      modelKey: "mock-v1",
      reviewedByUserId: null,
      reviewedAt: null,
      decisionSummary: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });

    const receipt = mapReceipt({
      id: "receipt_1",
      tenantId: "tenant_1",
      proposalItemId: "proposal_item_1",
      interactionId: "interaction_1",
      artifactId: "artifact_1",
      sourceExcerpt: "Please capture this change.",
      sourceIdentifiersJson: {
        messageId: "message-1"
      },
      artifactLink: "demo/artifact.json",
      threadMetadataJson: {
        threadId: "thread-1"
      },
      messageMetadataJson: {
        mailbox: "vault"
      },
      createdAt: new Date()
    });

    expect(proposal.state).toBe("pending_review");
    expect(receipt.sourceIdentifiersJson.messageId).toBe("message-1");
  });
});

describe("governed pipeline helper", () => {
  it("describes the ordered governed change pipeline", () => {
    expect(describeGovernedChangePipeline()).toHaveLength(10);
    expect(describeGovernedChangePipeline()[0]?.step).toContain("capture inbound");
  });
});
