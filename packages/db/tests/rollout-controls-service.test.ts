import { describe, expect, it } from "vitest";
import { buildSafeConfigMigrationPlan } from "../src/services/rollout-controls-service";

describe("rollout controls service helpers", () => {
  it("creates a safe migration plan with warnings for large schema jumps", () => {
    const plan = buildSafeConfigMigrationPlan({
      currentVersion: 2,
      currentSchemaVersion: 1,
      nextSchemaVersion: 3,
      releaseChannel: "stable",
      notes: []
    });

    expect(plan.nextVersion).toBe(3);
    expect(plan.warnings.length).toBeGreaterThan(0);
  });
});
