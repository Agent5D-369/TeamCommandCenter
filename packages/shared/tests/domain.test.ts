import { describe, expect, it } from "vitest";
import {
  interactionSchema,
  proposalItemSchema,
  receiptSchema,
  taskSchema
} from "../src";

describe("shared domain schemas", () => {
  it("validates normalized inbound interactions", () => {
    const interaction = interactionSchema.parse({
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
      normalizedText: "Normalized text",
      summary: "Summary",
      sourceReceivedAt: new Date(),
      occurredAt: new Date(),
      sourceIdentifiersJson: {
        messageId: "message-1"
      },
      metadataJson: {},
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });

    expect(interaction.direction).toBe("inbound");
  });

  it("requires source-backed receipts for proposal items", () => {
    const proposalItem = proposalItemSchema.parse({
      id: "proposal_item_1",
      tenantId: "tenant_1",
      proposalId: "proposal_1",
      operation: "create",
      targetType: "task",
      targetId: null,
      title: "Create task",
      description: null,
      patchJson: {
        title: "Follow up"
      },
      state: "pending_review",
      riskScore: 0.3,
      qualityScore: 0.8,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });

    const receipt = receiptSchema.parse({
      id: "receipt_1",
      tenantId: "tenant_1",
      proposalItemId: proposalItem.id,
      interactionId: "interaction_1",
      artifactId: "artifact_1",
      sourceExcerpt: "Please follow up tomorrow.",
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

    expect(receipt.proposalItemId).toBe(proposalItem.id);
  });

  it("supports task ownership and due dates", () => {
    const task = taskSchema.parse({
      id: "task_1",
      tenantId: "tenant_1",
      queueId: "queue_1",
      projectId: "project_1",
      ownerUserId: "user_1",
      interactionId: "interaction_1",
      proposalItemId: "proposal_item_1",
      title: "Follow up",
      description: null,
      status: "open",
      priority: "high",
      dueAt: new Date(),
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null
    });

    expect(task.ownerUserId).toBe("user_1");
  });
});
