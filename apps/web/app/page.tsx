import Link from "next/link";
import {
  dashboardQueues,
  getDemoDashboardSnapshot,
  proposalStates
} from "@operator-inbox/shared";
import { getPublicRuntimeConfig, getServerRuntimeConfig } from "@operator-inbox/config";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

const publicRuntime = getPublicRuntimeConfig();
const serverRuntime = getServerRuntimeConfig();
const demoSnapshot = getDemoDashboardSnapshot(serverRuntime.demoMode);

export default async function HomePage() {
  const session = await requireAppSession();

  return (
    <main className="dashboard-shell">
      <section
        className={cn(
          "glass-card mx-auto flex max-w-6xl flex-col gap-8 overflow-hidden p-8",
          "border-white/60"
        )}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <Badge>{publicRuntime.phaseLabel}</Badge>
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
                Governed execution-capture system
              </p>
              <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-stone-900 md:text-6xl">
                {publicRuntime.appName}
              </h1>
            </div>
            <p className="max-w-3xl text-base leading-7 text-stone-700 md:text-lg">
              Vault-first, approval-first orchestration for Email and Telegram intake. The Vault
              Inbox path now normalizes inbound email into governed `Interaction` records with
              fixture-driven local simulation and reviewable artifacts.
            </p>
          </div>

          <div className="glass-card flex min-w-64 flex-col gap-3 p-4">
            <div className="flex items-center justify-between text-sm text-stone-600">
              <span>Release</span>
              <span className="font-medium uppercase">{publicRuntime.releaseChannel}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-stone-600">
              <span>Version</span>
              <span className="font-medium">{publicRuntime.appVersion}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-stone-600">
              <span>Demo mode</span>
              <span className="font-medium">{serverRuntime.demoMode ? "Enabled" : "Disabled"}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-stone-600">
              <span>Execution target</span>
              <span className="font-medium">{serverRuntime.appEnv}</span>
            </div>
          </div>
        </div>

        <div className="dashboard-grid">
          <Card>
            <CardHeader>
              <CardDescription>Approval Inbox</CardDescription>
              <CardTitle>{demoSnapshot.approvalInbox.pendingCount} items pending</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <p>
                ProposalItems remain reviewable and editable before any write reaches the Vault.
              </p>
              <div className="flex flex-wrap gap-2">
                {proposalStates.map((state) => (
                  <Badge key={state} variant={state === "needs_clarification" ? "warm" : "secondary"}>
                    {state}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Queues</CardDescription>
              <CardTitle>Native v1 queue topology</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm text-stone-700">
              {dashboardQueues.map((queue) => (
                <div
                  key={queue}
                  className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2"
                >
                  <span>{queue}</span>
                  <span className="font-medium">{demoSnapshot.queueDepths[queue]}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Capture Surfaces</CardDescription>
              <CardTitle>Email-First Core</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <p>Email and Telegram are the only real capture surfaces in Phase 1.</p>
              <ul className="space-y-2 pl-5">
                <li>Vault Inbox forwarding / CC / BCC path</li>
                <li>Gmail / Google Workspace read-only path</li>
                <li>Telegram DM, full-capture, and mention-only modes</li>
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="dashboard-grid">
          <Card>
            <CardHeader>
              <CardDescription>Provider isolation</CardDescription>
              <CardTitle>Abstractions committed before integrations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-stone-700">
              <p>`ChannelAdapter` protects portal-specific capture logic.</p>
              <p>`ProviderGateway` protects AI/runtime portability.</p>
              <p>Approval and Vault writes stay provider-agnostic and review-first.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Health endpoints</CardDescription>
              <CardTitle>Local runtime checks</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Web</span>
                <Link className="font-medium text-emerald-800" href="/api/healthz">
                  /api/healthz
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Readiness</span>
                <Link className="font-medium text-emerald-800" href="/api/readyz">
                  /api/readyz
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Approval Inbox</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/approval-inbox?tenant=${session.tenantSlug}&queue=Support`}
                >
                  /approval-inbox
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Ops Admin Wizard</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/ops-admin-wizard?tenant=${session.tenantSlug}`}
                >
                  /ops-admin-wizard
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Interactions</span>
                <Link className="font-medium text-emerald-800" href={`/interactions?tenant=${session.tenantSlug}`}>
                  /interactions
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Tasks</span>
                <Link className="font-medium text-emerald-800" href={`/tasks?tenant=${session.tenantSlug}`}>
                  /tasks
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Decisions</span>
                <Link className="font-medium text-emerald-800" href={`/decisions?tenant=${session.tenantSlug}`}>
                  /decisions
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Profiles</span>
                <Link className="font-medium text-emerald-800" href={`/profiles?tenant=${session.tenantSlug}`}>
                  /profiles
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Search</span>
                <Link className="font-medium text-emerald-800" href={`/search?tenant=${session.tenantSlug}&q=Jordan`}>
                  /search
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Personal View</span>
                <Link className="font-medium text-emerald-800" href={`/me?tenant=${session.tenantSlug}`}>
                  /me
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Source Mapping</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/admin/source-mapping?tenant=${session.tenantSlug}`}
                >
                  /admin/source-mapping
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Golden Threads</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/admin/calibration?tenant=${session.tenantSlug}`}
                >
                  /admin/calibration
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Telemetry</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/admin/telemetry?tenant=${session.tenantSlug}`}
                >
                  /admin/telemetry
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Rollout Controls</span>
                <Link
                  className="font-medium text-emerald-800"
                  href={`/admin/rollout?tenant=${session.tenantSlug}`}
                >
                  /admin/rollout
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Observability</span>
                <Link className="font-medium text-emerald-800" href={`/admin/observability?tenant=${session.tenantSlug}`}>
                  /admin/observability
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Fixture Demo</span>
                <Link className="font-medium text-emerald-800" href={`/admin/demo?tenant=${session.tenantSlug}`}>
                  /admin/demo
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Dead Letter</span>
                <Link className="font-medium text-emerald-800" href={`/admin/dead-letter?tenant=${session.tenantSlug}`}>
                  /admin/dead-letter
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stone-200/70 bg-white/70 px-3 py-2">
                <span>Trash</span>
                <Link className="font-medium text-emerald-800" href={`/admin/trash?tenant=${session.tenantSlug}`}>
                  /admin/trash
                </Link>
              </div>
              <p>Worker health is exposed separately on port {serverRuntime.workerPort}.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Demo tenants</CardDescription>
              <CardTitle>{demoSnapshot.tenantName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              <p>
                Demo mode exposes placeholder counts and proposal summaries without touching live
                credentials.
              </p>
              <div className="rounded-xl border border-dashed border-stone-300 px-3 py-3">
                {demoSnapshot.latestProposalSummary}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
