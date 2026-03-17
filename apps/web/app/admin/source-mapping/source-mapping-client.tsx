"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { TelegramAdminState } from "@operator-inbox/shared/client";
import { telegramAdminStateSchema } from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type ApiResponse = {
  ok: boolean;
  persistence: string;
  state: TelegramAdminState;
};

export function SourceMappingClient({ tenantSlug }: { tenantSlug: string }) {
  const [state, setState] = useState<TelegramAdminState>({
    tenantSlug,
    sources: [],
    linkedUsers: []
  });
  const [status, setStatus] = useState("Loading source mappings...");
  const [persistence, setPersistence] = useState("loading");

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/admin/source-mapping?tenantSlug=${tenantSlug}`);
      const payload = (await response.json()) as ApiResponse;

      if (!payload.ok) {
        setStatus("Failed to load source mappings.");
        return;
      }

      setState(telegramAdminStateSchema.parse(payload.state));
      setPersistence(payload.persistence);
      setStatus("Source mappings loaded.");
    })();
  }, [tenantSlug]);

  async function save(nextState: TelegramAdminState) {
    setStatus("Saving source mappings...");

    const response = await fetch("/api/admin/source-mapping", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(nextState)
    });
    const payload = (await response.json()) as ApiResponse;

    if (!payload.ok) {
      setStatus("Save failed.");
      return;
    }

    setState(telegramAdminStateSchema.parse(payload.state));
    setPersistence(payload.persistence);
    setStatus("Source mappings saved.");
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-3 p-6">
          <Badge>Telegram Portal</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Source mapping and linked users</h1>
          <p className="max-w-3xl text-base text-stone-700">
            Governed Telegram setup for DM, full-capture, and mention-only sources. Nothing is
            captured from regular groups by default unless a source is explicitly mapped.
          </p>
          <div className="text-sm text-stone-700">
            Tenant: {tenantSlug} · Persistence: {persistence} · Status: {status}
          </div>
          <Link className="text-sm font-medium text-emerald-800" href="/">
            Back to dashboard
          </Link>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-6">
            {state.sources.map((source) => (
              <Card key={source.sourceId}>
                <CardHeader>
                  <CardDescription>{source.sourceId}</CardDescription>
                  <CardTitle>{source.displayName}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 text-sm text-stone-700 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span>Mode</span>
                    <select
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.mode}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  mode: event.target.value as typeof item.mode
                                }
                              : item
                          )
                        })
                      }
                    >
                      <option value="telegram_dm">DM mode</option>
                      <option value="telegram_full_capture">Designated full-capture</option>
                      <option value="telegram_mention_only">Mention / command only</option>
                    </select>
                  </label>
                  <label className="grid gap-2">
                    <span>Status</span>
                    <select
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.status}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  status: event.target.value as typeof item.status
                                }
                              : item
                          )
                        })
                      }
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="disabled">Disabled</option>
                      <option value="error">Error</option>
                    </select>
                  </label>
                  <label className="grid gap-2">
                    <span>Queue ID</span>
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.queueId ?? ""}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  queueId: event.target.value || null
                                }
                              : item
                          )
                        })
                      }
                    />
                  </label>
                  <label className="grid gap-2">
                    <span>Bot username</span>
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.botUsername}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  botUsername: event.target.value
                                }
                              : item
                          )
                        })
                      }
                    />
                  </label>
                  <label className="grid gap-2">
                    <span>Chat ID</span>
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.chatId ?? ""}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  chatId: event.target.value || null
                                }
                              : item
                          )
                        })
                      }
                    />
                  </label>
                  <label className="grid gap-2">
                    <span>Thread ID</span>
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={source.threadId ?? ""}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  threadId: event.target.value || null
                                }
                              : item
                          )
                        })
                      }
                    />
                  </label>
                  <label className="md:col-span-2 flex items-center justify-between rounded-2xl border border-stone-300 bg-white/70 px-4 py-3">
                    <span>Allow plain-language capture in this source</span>
                    <input
                      type="checkbox"
                      checked={source.capturePlainLanguage}
                      onChange={(event) =>
                        setState({
                          ...state,
                          sources: state.sources.map((item) =>
                            item.sourceId === source.sourceId
                              ? {
                                  ...item,
                                  capturePlainLanguage: event.target.checked
                                }
                              : item
                          )
                        })
                      }
                    />
                  </label>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-6">
            <Card>
              <CardHeader>
                <CardDescription>Linked-user placeholders</CardDescription>
                <CardTitle>Telegram identities</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {state.linkedUsers.map((user, index) => (
                  <div
                    className="grid gap-3 rounded-2xl border border-stone-300 bg-white/70 p-4"
                    key={user.telegramUserId}
                  >
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={user.displayName}
                      onChange={(event) =>
                        setState({
                          ...state,
                          linkedUsers: state.linkedUsers.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, displayName: event.target.value } : item
                          )
                        })
                      }
                    />
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={user.username ?? ""}
                      onChange={(event) =>
                        setState({
                          ...state,
                          linkedUsers: state.linkedUsers.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, username: event.target.value || null } : item
                          )
                        })
                      }
                    />
                    <input
                      className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                      value={user.linkedUserId ?? ""}
                      onChange={(event) =>
                        setState({
                          ...state,
                          linkedUsers: state.linkedUsers.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, linkedUserId: event.target.value || null }
                              : item
                          )
                        })
                      }
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            <button
              className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
              type="button"
              onClick={() => void save(state)}
            >
              Save Telegram mappings
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
