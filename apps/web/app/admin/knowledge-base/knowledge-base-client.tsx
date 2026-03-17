"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  createDefaultKnowledgeBase,
  type KnowledgeBaseEntry,
  type KnowledgeBaseState
} from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function KnowledgeBaseClient({ tenantSlug }: { tenantSlug: string }) {
  const [state, setState] = useState<KnowledgeBaseState>(() => createDefaultKnowledgeBase("Loading tenant"));
  const [statusMessage, setStatusMessage] = useState("Loading knowledge base...");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const response = await fetch(`/api/admin/knowledge-base?tenantSlug=${tenantSlug}`);
      const payload = (await response.json()) as {
        ok: boolean;
        knowledgeBase: KnowledgeBaseState;
      };

      if (!payload.ok) {
        setStatusMessage("Failed to load knowledge base.");
        return;
      }

      setState(payload.knowledgeBase);
      setStatusMessage("Knowledge base loaded.");
    });
  }, [tenantSlug]);

  async function save(nextState: KnowledgeBaseState) {
    setState(nextState);
    setStatusMessage("Saving knowledge base...");

    const response = await fetch("/api/admin/knowledge-base", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        tenantSlug,
        knowledgeBase: nextState
      })
    });
    const payload = (await response.json()) as {
      ok: boolean;
      knowledgeBase: KnowledgeBaseState;
    };

    if (!payload.ok) {
      setStatusMessage("Failed to save knowledge base.");
      return;
    }

    setState(payload.knowledgeBase);
    setStatusMessage("Knowledge base saved.");
  }

  function updateEntry(entryId: string, updater: (entry: KnowledgeBaseEntry) => KnowledgeBaseEntry) {
    void save({
      entries: state.entries.map((entry) => (entry.id === entryId ? updater(entry) : entry))
    });
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>Knowledge Base</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">Tenant knowledge base</h1>
              <p className="mt-2 max-w-3xl text-stone-700">
                Keep tenant SOPs, offering descriptions, templates, and do/don’t rules in a small
                structured format that can be safely referenced during proposal generation.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Tenant: {tenantSlug}</div>
              <div>Status: {statusMessage}</div>
              <div>{isPending ? "Refreshing..." : "Ready"}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-emerald-800">
            <Link href={`/admin/settings?tenant=${tenantSlug}`}>Settings</Link>
            <Link href={`/admin/onboarding?tenant=${tenantSlug}`}>Onboarding</Link>
          </div>
        </div>

        <div className="grid gap-4">
          {state.entries.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardDescription>{entry.type}</CardDescription>
                    <CardTitle>{entry.title}</CardTitle>
                  </div>
                  <Badge variant={entry.status === "deprecated" ? "warm" : "secondary"}>
                    {entry.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 lg:grid-cols-2">
                <label className="grid gap-2 text-sm text-stone-700">
                  <span>Summary</span>
                  <input
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={entry.summary}
                    onBlur={(event) =>
                      updateEntry(entry.id, (previous) => ({ ...previous, summary: event.target.value }))
                    }
                  />
                </label>
                <label className="grid gap-2 text-sm text-stone-700">
                  <span>Status</span>
                  <select
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={entry.status}
                    onChange={(event) =>
                      updateEntry(entry.id, (previous) => ({
                        ...previous,
                        status: event.target.value as KnowledgeBaseEntry["status"],
                        updatedAt: new Date().toISOString()
                      }))
                    }
                  >
                    <option value="active">Active</option>
                    <option value="deprecated">Deprecated</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm text-stone-700 lg:col-span-2">
                  <span>Content</span>
                  <textarea
                    className="min-h-32 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={entry.content}
                    onBlur={(event) =>
                      updateEntry(entry.id, (previous) => ({
                        ...previous,
                        content: event.target.value,
                        updatedAt: new Date().toISOString()
                      }))
                    }
                  />
                </label>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
