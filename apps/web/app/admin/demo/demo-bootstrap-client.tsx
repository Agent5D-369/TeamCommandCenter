"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { DemoBootstrapResult } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DemoBootstrapResponse = {
  ok: boolean;
  result?: DemoBootstrapResult;
  message?: string;
};

export function DemoBootstrapClient({
  tenantSlug,
  demoMode
}: {
  tenantSlug: string;
  demoMode: boolean;
}) {
  const [result, setResult] = useState<DemoBootstrapResult | null>(null);
  const [statusMessage, setStatusMessage] = useState(
    demoMode
      ? "Run the fixture bootstrap to create deterministic email and Telegram interactions."
      : "Demo mode is disabled."
  );
  const [isPending, startTransition] = useTransition();

  async function runBootstrap() {
    setStatusMessage("Bootstrapping fixture-driven demo flow...");

    const response = await fetch("/api/admin/demo/bootstrap", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        tenantSlug
      })
    });
    const payload = (await response.json()) as DemoBootstrapResponse;

    if (!payload.ok || !payload.result) {
      setStatusMessage(payload.message ?? "Fixture bootstrap failed.");
      return;
    }

    setResult(payload.result);
    setStatusMessage("Fixture-driven governed loop is ready for review.");
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-6xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Local Demo</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Fixture bootstrap</h1>
          <p className="max-w-3xl text-base text-stone-700">
            This is the release-candidate proof path for local development: fixture intake,
            proposal generation, Approval Inbox review, Vault write, and search verification.
          </p>
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>AI proposes, humans approve.</strong> No automatic sending in v1.
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Bootstrap controls</CardDescription>
            <CardTitle>Deterministic local demo flow</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-stone-700">
            <div>Tenant: {tenantSlug}</div>
            <div data-testid="demo-bootstrap-status">{statusMessage}</div>
            <button
              className="rounded-xl bg-emerald-800 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
              data-testid="demo-bootstrap-button"
              disabled={!demoMode || isPending}
              onClick={() => startTransition(async () => runBootstrap())}
              type="button"
            >
              {isPending ? "Bootstrapping..." : "Run fixture bootstrap"}
            </button>
          </CardContent>
        </Card>

        {result ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card data-testid="demo-bootstrap-email">
              <CardHeader>
                <CardDescription>Email fixture</CardDescription>
                <CardTitle>{result.email.subject ?? "Email interaction"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                <div>Interaction: {result.email.interactionId}</div>
                <div>Thread key: {result.email.threadKey}</div>
                <div>{result.email.duplicate ? "Reused existing interaction." : "Created new interaction."}</div>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/interactions/${result.email.interactionId}?tenant=${tenantSlug}`}
                >
                  Open Interaction
                </Link>
              </CardContent>
            </Card>

            <Card data-testid="demo-bootstrap-telegram">
              <CardHeader>
                <CardDescription>Telegram fixture</CardDescription>
                <CardTitle>{result.telegram.subject ?? "Telegram interaction"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                <div>Interaction: {result.telegram.interactionId}</div>
                <div>Thread key: {result.telegram.threadKey ?? "Standalone"}</div>
                <div>
                  {result.telegram.duplicate ? "Reused existing interaction." : "Created new interaction."}
                </div>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/interactions/${result.telegram.interactionId}?tenant=${tenantSlug}`}
                >
                  Open Interaction
                </Link>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2" data-testid="demo-bootstrap-proposals">
              <CardHeader>
                <CardDescription>Generated proposals</CardDescription>
                <CardTitle>Approval-ready patch sets</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {result.proposals.map((proposal) => (
                  <div
                    className="rounded-2xl border border-stone-200 bg-white/75 px-4 py-4 text-sm text-stone-700"
                    data-testid={`bootstrap-proposal-${proposal.proposalId}`}
                    key={proposal.proposalId}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-medium text-stone-900">{proposal.summary}</div>
                        <div>
                          {proposal.itemCount} item{proposal.itemCount === 1 ? "" : "s"} ·{" "}
                          {proposal.receiptCount} receipt{proposal.receiptCount === 1 ? "" : "s"}
                        </div>
                      </div>
                      <Badge variant="secondary">
                        {proposal.reusedExistingProposal ? "reused" : "generated"}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-4">
                      <Link
                        className="font-medium text-emerald-800"
                        href={`/approval-inbox/${proposal.proposalId}?tenant=${tenantSlug}`}
                      >
                        Open proposal
                      </Link>
                      <Link
                        className="font-medium text-emerald-800"
                        href={`/interactions/${proposal.interactionId}?tenant=${tenantSlug}`}
                      >
                        Open interaction
                      </Link>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </section>
    </main>
  );
}
