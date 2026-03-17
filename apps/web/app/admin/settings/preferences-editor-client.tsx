"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  createDefaultTenantPreferences,
  dashboardQueues,
  type QueueName,
  type TenantPreferences
} from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  tenantSlug: string;
  mode: "onboarding" | "settings";
};

export function PreferencesEditorClient({ tenantSlug, mode }: Props) {
  const [preferences, setPreferences] = useState<TenantPreferences>(() =>
    createDefaultTenantPreferences("Loading tenant")
  );
  const [statusMessage, setStatusMessage] = useState("Loading preferences...");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const response = await fetch(`/api/admin/preferences?tenantSlug=${tenantSlug}`);
      const payload = (await response.json()) as {
        ok: boolean;
        preferences: TenantPreferences;
      };

      if (!payload.ok) {
        setStatusMessage("Failed to load preferences.");
        return;
      }

      setPreferences(payload.preferences);
      setStatusMessage("Preferences loaded.");
    });
  }, [tenantSlug]);

  async function save() {
    setStatusMessage("Saving preferences...");
    const response = await fetch("/api/admin/preferences", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        tenantSlug,
        preferences
      })
    });
    const payload = (await response.json()) as {
      ok: boolean;
      preferences: TenantPreferences;
    };

    if (!payload.ok) {
      setStatusMessage("Failed to save preferences.");
      return;
    }

    setPreferences(payload.preferences);
    setStatusMessage("Preferences saved.");
  }

  function updateQueueMapping(channel: string, queueKey: QueueName) {
    setPreferences((previous) => ({
      ...previous,
      defaultQueueMappings: {
        ...previous.defaultQueueMappings,
        [channel]: queueKey
      }
    }));
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>{mode === "onboarding" ? "Admin Onboarding" : "Settings"}</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">
                {mode === "onboarding" ? "Operator grounding" : "Operating preferences"}
              </h1>
              <p className="mt-2 max-w-3xl text-stone-700">
                Capture only the tenant settings that directly influence proposal quality, routing,
                urgency handling, and draft behavior.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Tenant: {tenantSlug}</div>
              <div>Status: {statusMessage}</div>
              <div>{isPending ? "Refreshing..." : "Ready"}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-emerald-800">
            <Link href={`/admin/knowledge-base?tenant=${tenantSlug}`}>Knowledge base</Link>
            <Link href={`/ops-admin-wizard?tenant=${tenantSlug}`}>Ops Admin Wizard</Link>
            <Link href="/">Dashboard</Link>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Core preferences</CardDescription>
            <CardTitle>Small, proposal-quality-focused setup</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-2">
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Team name</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.teamName}
                onChange={(event) =>
                  setPreferences((previous) => ({ ...previous, teamName: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Timezone</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.timezone}
                onChange={(event) =>
                  setPreferences((previous) => ({ ...previous, timezone: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Approval strictness</span>
              <select
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.approvalStrictness}
                onChange={(event) =>
                  setPreferences((previous) => ({
                    ...previous,
                    approvalStrictness: event.target.value as TenantPreferences["approvalStrictness"]
                  }))
                }
              >
                <option value="human_required">Human approval required</option>
                <option value="human_required_with_batching">Human approval with batching</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Draft tone preferences</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.draftTonePreferences.join(", ")}
                onChange={(event) =>
                  setPreferences((previous) => ({
                    ...previous,
                    draftTonePreferences: event.target.value
                      .split(",")
                      .map((value) => value.trim())
                      .filter(Boolean)
                  }))
                }
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-700 lg:col-span-2">
              <span>Draft vs flag-only rules</span>
              <textarea
                className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.draftVsFlagOnlyRules.join("\n")}
                onChange={(event) =>
                  setPreferences((previous) => ({
                    ...previous,
                    draftVsFlagOnlyRules: event.target.value
                      .split("\n")
                      .map((value) => value.trim())
                      .filter(Boolean)
                  }))
                }
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-700 lg:col-span-2">
              <span>Optional Team Operating Charter</span>
              <textarea
                className="min-h-36 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={preferences.teamOperatingCharter ?? ""}
                onChange={(event) =>
                  setPreferences((previous) => ({
                    ...previous,
                    teamOperatingCharter: event.target.value || null
                  }))
                }
              />
            </label>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Routing defaults</CardDescription>
              <CardTitle>Default queue mappings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(preferences.defaultQueueMappings).map(([channel, queue]) => (
                <label key={channel} className="flex items-center justify-between gap-4 text-sm text-stone-700">
                  <span className="font-medium">{channel}</span>
                  <select
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={queue}
                    onChange={(event) => updateQueueMapping(channel, event.target.value as QueueName)}
                  >
                    {dashboardQueues.map((queueKey) => (
                      <option key={queueKey} value={queueKey}>
                        {queueKey}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Business hours and follow-up defaults</CardDescription>
              <CardTitle>Operational timing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2 text-sm text-stone-700">
                  <span>Start hour</span>
                  <input
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    type="number"
                    value={preferences.businessHours.startHour}
                    onChange={(event) =>
                      setPreferences((previous) => ({
                        ...previous,
                        businessHours: {
                          ...previous.businessHours,
                          startHour: Number(event.target.value)
                        }
                      }))
                    }
                  />
                </label>
                <label className="grid gap-2 text-sm text-stone-700">
                  <span>End hour</span>
                  <input
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    type="number"
                    value={preferences.businessHours.endHour}
                    onChange={(event) =>
                      setPreferences((previous) => ({
                        ...previous,
                        businessHours: {
                          ...previous.businessHours,
                          endHour: Number(event.target.value)
                        }
                      }))
                    }
                  />
                </label>
              </div>
              <label className="grid gap-2 text-sm text-stone-700">
                <span>Urgency rules</span>
                <textarea
                  className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                  value={preferences.urgencyRules.map((rule) => `${rule.label}: ${rule.matchText} -> ${rule.routeToQueue ?? "none"} (${rule.priority})`).join("\n")}
                  onChange={(event) =>
                    setPreferences((previous) => ({
                      ...previous,
                      urgencyRules: event.target.value
                        .split("\n")
                        .map((line) => line.trim())
                        .filter(Boolean)
                        .map((line, index) => ({
                          label: `Rule ${index + 1}`,
                          matchText: line,
                          routeToQueue: "Ops",
                          priority: "medium" as const
                        }))
                    }))
                  }
                />
              </label>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <button
            className="rounded-xl bg-emerald-800 px-5 py-3 text-sm font-medium text-white"
            onClick={() => void save()}
            type="button"
          >
            Save preferences
          </button>
        </div>
      </section>
    </main>
  );
}
