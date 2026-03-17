"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { ReleaseChannel, RolloutDashboard } from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  initialDashboard: RolloutDashboard;
};

export function RolloutControlsClient({ initialDashboard }: Props) {
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [statusMessage, setStatusMessage] = useState("Rollout controls loaded.");
  const [rolloutNotes, setRolloutNotes] = useState(initialDashboard.releaseMetadata.rolloutNotes);
  const [migrationNotes, setMigrationNotes] = useState(
    initialDashboard.releaseMetadata.migrationNotes.join("\n")
  );
  const [releaseChannel, setReleaseChannel] = useState<ReleaseChannel>(
    initialDashboard.tenantReleaseChannel
  );
  const [isPending, startTransition] = useTransition();

  async function runAction(payload: Record<string, unknown>) {
    setStatusMessage("Saving rollout controls...");

    const response = await fetch("/api/admin/rollout", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const result = (await response.json()) as {
      ok: boolean;
      dashboard: RolloutDashboard;
    };

    if (!result.ok) {
      setStatusMessage("Failed to update rollout controls.");
      return;
    }

    setDashboard(result.dashboard);
    setReleaseChannel(result.dashboard.tenantReleaseChannel);
    setRolloutNotes(result.dashboard.releaseMetadata.rolloutNotes);
    setMigrationNotes(result.dashboard.releaseMetadata.migrationNotes.join("\n"));
    setStatusMessage("Rollout controls updated.");
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>Rollout Controls</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">Operational controls</h1>
              <p className="mt-2 max-w-3xl text-stone-700">
                Tenant-safe metering, release metadata, feature flags, config-version control, and
                support snapshot stubs for practical v1 operations.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Tenant: {dashboard.tenantSlug}</div>
              <div>App version: {dashboard.appVersion}</div>
              <div>{isPending ? "Saving..." : statusMessage}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-emerald-800">
            <Link href={`/admin/settings?tenant=${dashboard.tenantSlug}`}>Settings</Link>
            <Link href={`/admin/telemetry?tenant=${dashboard.tenantSlug}`}>Proposal telemetry</Link>
            <Link href="/">Dashboard</Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {dashboard.usage.metrics.map((metric) => (
            <Card key={metric.metricKey}>
              <CardHeader>
                <CardDescription>{metric.label}</CardDescription>
                <CardTitle>
                  {metric.counter.toLocaleString()} {metric.unit}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-stone-700">
                {metric.warning ? (
                  <Badge variant={metric.warning.level === "critical" ? "warm" : "secondary"}>
                    {metric.warning.level}
                  </Badge>
                ) : (
                  <span>Within threshold</span>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Release metadata</CardDescription>
              <CardTitle>{dashboard.releaseMetadata.appVersion}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-stone-700">
              <label className="grid gap-2">
                <span>Release channel</span>
                <select
                  className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                  value={releaseChannel}
                  onChange={(event) => setReleaseChannel(event.target.value as ReleaseChannel)}
                >
                  <option value="alpha">alpha</option>
                  <option value="stable">stable</option>
                </select>
              </label>
              <label className="grid gap-2">
                <span>Rollout notes</span>
                <textarea
                  className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                  value={rolloutNotes}
                  onChange={(event) => setRolloutNotes(event.target.value)}
                />
              </label>
              <label className="grid gap-2">
                <span>Migration notes</span>
                <textarea
                  className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                  value={migrationNotes}
                  onChange={(event) => setMigrationNotes(event.target.value)}
                />
              </label>
              <button
                className="rounded-xl bg-emerald-800 px-5 py-3 text-sm font-medium text-white"
                type="button"
                onClick={() =>
                  startTransition(async () => {
                    await runAction({
                      action: "save_release_metadata",
                      tenantSlug: dashboard.tenantSlug,
                      releaseChannel,
                      rolloutNotes,
                      migrationNotes: migrationNotes
                        .split("\n")
                        .map((value) => value.trim())
                        .filter(Boolean),
                      actorUserId: null
                    });
                  })
                }
              >
                Save release metadata
              </button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Feature flags</CardDescription>
              <CardTitle>Per-tenant release-safe toggles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {dashboard.featureFlags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-center justify-between rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-stone-900">{flag.key}</div>
                    <div className="text-xs text-stone-500">
                      {flag.releaseChannel ?? "all channels"} · {flag.type}
                    </div>
                  </div>
                  <button
                    className="rounded-full border border-stone-300 px-3 py-1 text-xs"
                    type="button"
                    onClick={() =>
                      startTransition(async () => {
                        await runAction({
                          action: "toggle_flag",
                          tenantSlug: dashboard.tenantSlug,
                          key: flag.key,
                          enabled: !flag.enabled,
                          releaseChannel: flag.releaseChannel,
                          actorUserId: null
                        });
                      })
                    }
                  >
                    {flag.enabled ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Config versions</CardDescription>
              <CardTitle>Versioned tenant config rollout</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <button
                className="rounded-xl bg-stone-900 px-5 py-3 text-sm font-medium text-white"
                type="button"
                onClick={() =>
                  startTransition(async () => {
                    await runAction({
                      action: "create_candidate_config",
                      tenantSlug: dashboard.tenantSlug,
                      schemaVersion: dashboard.configVersions[0]?.schemaVersion ?? 1,
                      notes: ["Candidate created from admin rollout controls."],
                      actorUserId: null
                    });
                  })
                }
              >
                Create candidate version
              </button>
              {dashboard.configVersions.map((version) => (
                <div
                  key={version.id}
                  className="rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-stone-900">v{version.version}</div>
                      <div className="text-xs text-stone-500">
                        schema {version.schemaVersion} · {version.rolloutStatus}
                      </div>
                    </div>
                    <button
                      className="rounded-full border border-stone-300 px-3 py-1 text-xs"
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          await runAction({
                            action: "activate_config",
                            tenantSlug: dashboard.tenantSlug,
                            versionId: version.id,
                            actorUserId: null
                          });
                        })
                      }
                    >
                      {dashboard.activeConfigVersionId === version.id ? "Active" : "Activate"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-stone-600 whitespace-pre-wrap">
                    {version.notes ?? "No migration notes."}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Support export stub</CardDescription>
              <CardTitle>Tenant snapshot preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <p>
                This is intentionally a stubbed JSON support export for v1. It is meant to reduce
                support burden, not become a general-purpose export product.
              </p>
              <pre className="max-h-96 overflow-auto rounded-2xl border border-stone-200/80 bg-white/80 p-4 text-xs">
                {JSON.stringify(dashboard.snapshotStub, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
