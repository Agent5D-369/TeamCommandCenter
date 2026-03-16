import { describe, expect, it } from "vitest";
import { buildWorkerStatus } from "@operator-inbox/shared";

describe("worker status", () => {
  it("reports worker health metadata", () => {
    expect(
      buildWorkerStatus({
        appEnv: "local",
        appVersion: "0.1.0-dev",
        releaseChannel: "alpha",
        demoMode: true
      }).service
    ).toBe("worker");
  });
});
