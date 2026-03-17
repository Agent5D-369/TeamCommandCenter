import { describe, expect, it } from "vitest";
import { proposalQualityTelemetrySummarySchema } from "../src";

describe("proposal quality telemetry schemas", () => {
  it("validates a lightweight telemetry summary", () => {
    const summary = proposalQualityTelemetrySummarySchema.parse({
      tenantId: "tenant-1",
      tenantSlug: "quicklaunch-demo",
      generatedAt: new Date().toISOString(),
      dateRange: {
        start: null,
        end: null
      },
      overall: {
        proposalCount: 4,
        approvalRate: 0.5,
        editRate: 0.25,
        rejectRate: 0.25,
        needsClarificationRate: 0.25,
        averageTimeToApprovalHours: 6,
        proposalsPerThread: 1.33,
        acceptedDraftRate: 0.5
      },
      byProvider: [
        {
          providerKey: "mock-openai-compatible",
          modelKey: "mock-governed-v1",
          metrics: {
            proposalCount: 4,
            approvalRate: 0.5,
            editRate: 0.25,
            rejectRate: 0.25,
            needsClarificationRate: 0.25,
            averageTimeToApprovalHours: 6,
            proposalsPerThread: 1.33,
            acceptedDraftRate: 0.5
          },
          proposalCount: 4
        }
      ],
      byQueue: [
        {
          queue: "Ops",
          proposalCount: 2,
          approvalRate: 0.5,
          rejectRate: 0,
          needsClarificationRate: 0
        }
      ],
      recentSignals: ["Mock provider approval rate is 50%."]
    });

    expect(summary.overall.proposalCount).toBe(4);
  });
});
