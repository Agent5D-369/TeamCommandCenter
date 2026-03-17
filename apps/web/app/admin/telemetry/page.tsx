import { createProposalQualityTelemetryService, prisma } from "@operator-inbox/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function formatPercent(value: number) {
  return `${(value * 100).toFixed(0)}%`;
}

export default async function AdminTelemetryPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const start = typeof params.start === "string" ? params.start : null;
  const end = typeof params.end === "string" ? params.end : null;
  const telemetry = await createProposalQualityTelemetryService(prisma).getSummary(
    tenantSlug,
    start,
    end
  );

  return (
    <main className="dashboard-shell">
      <section className="glass-card mx-auto flex max-w-6xl flex-col gap-6 p-8">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">Internal telemetry</p>
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">
            Proposal Quality Telemetry
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-stone-700">
            Tenant-scoped proposal quality signals derived from governed review activity, draft
            acceptance, and approval outcomes. This stays lightweight on purpose.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription>Proposal count</CardDescription>
              <CardTitle>{telemetry.overall.proposalCount}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-stone-700">
              Proposals per thread: {telemetry.overall.proposalsPerThread.toFixed(2)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Approval rate</CardDescription>
              <CardTitle>{formatPercent(telemetry.overall.approvalRate)}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-stone-700">
              Avg time to approval: {telemetry.overall.averageTimeToApprovalHours.toFixed(1)}h
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Edit rate</CardDescription>
              <CardTitle>{formatPercent(telemetry.overall.editRate)}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-stone-700">
              Needs clarification: {formatPercent(telemetry.overall.needsClarificationRate)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Accepted draft rate</CardDescription>
              <CardTitle>{formatPercent(telemetry.overall.acceptedDraftRate)}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-stone-700">
              Reject rate: {formatPercent(telemetry.overall.rejectRate)}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>By provider</CardDescription>
              <CardTitle>Provider comparison</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {telemetry.byProvider.map((provider) => (
                <div
                  key={`${provider.providerKey}-${provider.modelKey ?? "unknown"}`}
                  className="rounded-2xl border border-stone-200/80 bg-white/80 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-stone-900">{provider.providerKey}</span>
                    <span className="text-xs text-stone-500">{provider.modelKey ?? "n/a"}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <span>Approval {formatPercent(provider.metrics.approvalRate)}</span>
                    <span>Edit {formatPercent(provider.metrics.editRate)}</span>
                    <span>Reject {formatPercent(provider.metrics.rejectRate)}</span>
                    <span>Drafts {formatPercent(provider.metrics.acceptedDraftRate)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>By queue</CardDescription>
              <CardTitle>Queue review pressure</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {telemetry.byQueue.map((queue) => (
                <div
                  key={queue.queue}
                  className="rounded-2xl border border-stone-200/80 bg-white/80 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-stone-900">{queue.queue}</span>
                    <span>{queue.proposalCount} proposals</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <span>Approval {formatPercent(queue.approvalRate)}</span>
                    <span>Reject {formatPercent(queue.rejectRate)}</span>
                    <span>Clarify {formatPercent(queue.needsClarificationRate)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Recent signals</CardDescription>
            <CardTitle>Operator readout</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-stone-700">
            {telemetry.recentSignals.map((signal) => (
              <p key={signal}>{signal}</p>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
