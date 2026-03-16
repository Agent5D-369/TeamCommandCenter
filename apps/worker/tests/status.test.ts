import { describe, expect, it } from "vitest";
import { buildWorkerStatus } from "@operator-inbox/shared";

describe("worker status", () => {
  it("reports worker health metadata", () => {
    expect(
      buildWorkerStatus({
        appEnv: "local",
        appVersion: "0.1.0-dev",
        releaseChannel: "alpha",
        demoMode: true,
        proposalRunsProcessed: 3,
        lastProposalRunAt: "2026-03-16T12:00:00.000Z",
        lastError: null
      }).service
    ).toBe("worker");
  });
});
