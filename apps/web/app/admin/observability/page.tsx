import { createObservabilityService, prisma } from "@operator-inbox/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminObservabilityPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const dashboard = await createObservabilityService(prisma).getDashboard(tenantSlug);

  return (
    <main className="dashboard-shell">
      <section className="glass-card mx-auto flex max-w-7xl flex-col gap-6 p-8">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">Operator observability</p>
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">System Operations</h1>
          <p className="max-w-3xl text-sm leading-6 text-stone-700">
            AI proposes, humans approve. This page tracks ingress, review, and failure pressure
            without turning v1 into a heavy analytics product.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {dashboard.queueDepth.map((entry) => (
            <Card key={entry.queue}>
              <CardHeader>
                <CardDescription>{entry.queue}</CardDescription>
                <CardTitle>{entry.pendingProposals} pending proposals</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-stone-700">
                {entry.openTasks} open task{entry.openTasks === 1 ? "" : "s"}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Recent inbound events</CardDescription>
              <CardTitle>Ingress trail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {dashboard.recentInboundEvents.map((event) => (
                <div key={event.id} className="rounded-2xl border border-stone-200 bg-white/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-stone-900">{event.eventType}</span>
                    <span className="text-xs text-stone-500">{event.occurredAt}</span>
                  </div>
                  <div className="mt-2 text-xs text-stone-600">
                    {event.entityType} · {event.entityId}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Failed jobs</CardDescription>
              <CardTitle>Dead-letter candidates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {dashboard.failedJobs.map((job) => (
                <div key={job.id} className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-stone-900">{job.runType}</span>
                    <span className="text-xs text-stone-500">{job.createdAt}</span>
                  </div>
                  <div className="mt-2 text-xs text-stone-700">{job.errorMessage ?? "Unknown error"}</div>
                  <div className="mt-1 text-xs text-stone-500">{job.sourceLabel}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Recent proposal generation</CardDescription>
              <CardTitle>Provider processing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {dashboard.recentProposalGeneration.map((run) => (
                <div key={run.id} className="rounded-2xl border border-stone-200 bg-white/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-stone-900">{run.status}</span>
                    <span className="text-xs text-stone-500">{run.createdAt}</span>
                  </div>
                  <div className="mt-2 text-xs text-stone-600">
                    Interaction {run.interactionId ?? "n/a"} · Proposal {run.proposalId ?? "n/a"}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Recent approvals</CardDescription>
              <CardTitle>Human review trail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {dashboard.recentApprovals.map((event) => (
                <div key={event.id} className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-stone-900">{event.entityId}</span>
                    <span className="text-xs text-stone-500">{event.occurredAt}</span>
                  </div>
                  <div className="mt-2 text-xs text-stone-600">
                    Reviewed by {event.actorUserId ?? "system"}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
