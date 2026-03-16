import { describe, expect, it } from "vitest";
import { getDemoDashboardSnapshot } from "../src/index";

describe("demo dashboard snapshot", () => {
  it("returns placeholder queue depths when demo mode is enabled", () => {
    expect(getDemoDashboardSnapshot(true).queueDepths.Support).toBeGreaterThan(0);
  });
});
