import { describe, expect, it } from "vitest";
import { rolloutActionSchema, rolloutDashboardSchema } from "../src";

describe("rollout controls schemas", () => {
  it("validates rollout dashboard payloads", () => {
    const dashboard = rolloutDashboardSchema.parse({
      tenantId: "tenant-1",
      tenantSlug: "quicklaunch-demo",
      tenantName: "QuickLaunch Demo Tenant",
      tenantReleaseChannel: "alpha",
      appVersion: "0.1.0-dev",
      releaseMetadata: {
        appVersion: "0.1.0-dev",
        releaseChannel: "alpha",
        rolloutNotes: "Alpha rollout.",
        migrationNotes: ["Promote candidates before go-live."],
        updatedAt: new Date().toISOString()
      },
      usage: {
        periodLabel: "2026-03",
        metrics: [
          {
            metricKey: "interactions_processed",
            label: "Interactions processed",
            counter: 12,
            unit: "count",
            warning: null
          }
        ],
        warnings: []
      },
      featureFlags: [],
      configVersions: [],
      activeConfigVersionId: null,
      snapshotStub: {
        tenantSlug: "quicklaunch-demo",
        generatedAt: new Date().toISOString(),
        releaseChannel: "alpha",
        appVersion: "0.1.0-dev",
        activeConfigVersion: null,
        featureFlags: [],
        usageSummary: [
          {
            metricKey: "interactions_processed",
            label: "Interactions processed",
            counter: 12,
            unit: "count",
            warning: null
          }
        ]
      }
    });

    expect(dashboard.usage.metrics[0]?.metricKey).toBe("interactions_processed");
  });

  it("validates rollout actions", () => {
    const action = rolloutActionSchema.parse({
      action: "toggle_flag",
      tenantSlug: "quicklaunch-demo",
      key: "approval_inbox_batching",
      enabled: true,
      releaseChannel: "stable",
      actorUserId: null
    });

    expect(action.action).toBe("toggle_flag");
  });
});
