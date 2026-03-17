"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  dashboardQueues,
  type ApprovalInboxListItem,
  type QueueName
} from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type InboxResponse = {
  ok: boolean;
  proposals: ApprovalInboxListItem[];
};

function riskVariant(riskLevel: ApprovalInboxListItem["riskLevel"]) {
  if (riskLevel === "high") {
    return "warm" as const;
  }

  if (riskLevel === "medium") {
    return "secondary" as const;
  }

  return "default" as const;
}

export function ApprovalInboxClient({
  tenantSlug,
  initialQueue
}: {
  tenantSlug: string;
  initialQueue: string;
}) {
  const [activeQueue, setActiveQueue] = useState<QueueName>(
    dashboardQueues.includes(initialQueue as QueueName) ? (initialQueue as QueueName) : "Support"
  );
  const [proposals, setProposals] = useState<ApprovalInboxListItem[]>([]);
  const [statusMessage, setStatusMessage] = useState("Loading Approval Inbox...");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      setStatusMessage(`Loading ${activeQueue} proposals...`);
      const response = await fetch(
        `/api/approval-inbox?tenantSlug=${tenantSlug}&queue=${encodeURIComponent(activeQueue)}`
      );
      const payload = (await response.json()) as InboxResponse;

      if (!payload.ok) {
        setStatusMessage("Failed to load approval proposals.");
        return;
      }

      setProposals(payload.proposals);
      setStatusMessage(`Loaded ${payload.proposals.length} proposal bundles for ${activeQueue}.`);
    });
  }, [activeQueue, tenantSlug]);

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>Approval Inbox</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">
                Responsible AI operations for the Vault
              </h1>
              <p className="mt-2 max-w-3xl text-base text-stone-700">
                Review AI-generated patch sets, inspect receipts, edit safe fields, and approve only
                what should be written into the Vault.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Tenant: {tenantSlug}</div>
              <div>Status: {statusMessage}</div>
              <div>{isPending ? "Refreshing..." : "Ready"}</div>
            </div>
          </div>
          <Link className="text-sm font-medium text-emerald-800" href="/">
            Back to dashboard
          </Link>
        </div>

        <div className="flex flex-wrap gap-3">
          {dashboardQueues.map((queue) => (
            <button
              className={`rounded-full border px-4 py-2 text-sm font-medium ${
                queue === activeQueue
                  ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                  : "border-stone-300 bg-white/70 text-stone-700"
              }`}
              key={queue}
              onClick={() => setActiveQueue(queue)}
              type="button"
            >
              {queue}
            </button>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardDescription>{activeQueue} queue</CardDescription>
            <CardTitle>Proposal bundles awaiting review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {proposals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 px-4 py-8 text-sm text-stone-600">
                No proposals are waiting in this queue.
              </div>
            ) : (
              proposals.map((proposal) => (
                <Link
                  className="block rounded-2xl border border-stone-200 bg-white/80 px-5 py-5 transition hover:border-emerald-700/40 hover:bg-emerald-50/50"
                  data-testid={`proposal-card-${proposal.proposalId}`}
                  href={`/approval-inbox/${proposal.proposalId}?tenant=${tenantSlug}`}
                  key={proposal.proposalId}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{proposal.status.replace(/_/g, " ")}</Badge>
                        <Badge variant={riskVariant(proposal.riskLevel)}>
                          {proposal.riskLevel} risk
                        </Badge>
                        <Badge variant="secondary">{proposal.sourceKind}</Badge>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-stone-900">{proposal.summary}</div>
                        <div className="mt-1 text-sm text-stone-600">
                          {proposal.sourceLabel} · {proposal.queue} · {proposal.itemCount} item
                          {proposal.itemCount === 1 ? "" : "s"}
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-2 text-sm text-stone-600 lg:min-w-72">
                      <div className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
                        <span>Suggested owner</span>
                        <span className="font-medium">{proposal.suggestedOwner ?? "Unassigned"}</span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
                        <span>Thread</span>
                        <span className="font-medium">{proposal.threadKey ?? "Standalone"}</span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
                        <span>Created</span>
                        <span className="font-medium">
                          {new Date(proposal.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
