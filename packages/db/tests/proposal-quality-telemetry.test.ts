import { describe, expect, it } from "vitest";
import { summarizeProposalQualityTelemetry } from "../src/services/proposal-quality-telemetry-service";

describe("proposal quality telemetry service", () => {
  it("aggregates lightweight tenant metrics", () => {
    const summary = summarizeProposalQualityTelemetry(
      "tenant-1",
      "quicklaunch-demo",
      [
        {
          id: "proposal-1",
          state: "approved",
          providerKey: "mock-openai-compatible",
          modelKey: "mock-governed-v1",
          createdAt: new Date("2026-03-10T10:00:00.000Z"),
          reviewedAt: new Date("2026-03-10T12:00:00.000Z"),
          interaction: {
            sourceThreadKey: "thread-1",
            queue: {
              key: "Ops"
            }
          },
          draftReplies: [
            {
              approvalState: "approved"
            }
          ]
        },
        {
          id: "proposal-2",
          state: "rejected",
          providerKey: "mock-openai-compatible",
          modelKey: "mock-governed-v1",
          createdAt: new Date("2026-03-11T10:00:00.000Z"),
          reviewedAt: new Date("2026-03-11T11:00:00.000Z"),
          interaction: {
            sourceThreadKey: "thread-2",
            queue: {
              key: "Sales"
            }
          },
          draftReplies: []
        }
      ],
      [
        {
          id: "event-1",
          tenantId: "tenant-1",
          entityType: "proposal_item",
          entityId: "item-1",
          eventType: "proposal_item.edited",
          actorType: "user",
          actorUserId: "user-1",
          payloadJson: {
            proposalId: "proposal-1"
          },
          occurredAt: new Date("2026-03-10T11:00:00.000Z"),
          createdAt: new Date("2026-03-10T11:00:00.000Z")
        }
      ],
      null,
      null
    );

    expect(summary.overall.proposalCount).toBe(2);
    expect(summary.overall.approvalRate).toBe(0.5);
    expect(summary.overall.editRate).toBe(0.5);
    expect(summary.byQueue[0]?.queue).toBe("Support");
  });
});
