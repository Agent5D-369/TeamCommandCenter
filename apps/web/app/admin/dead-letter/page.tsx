import { createObservabilityService, prisma } from "@operator-inbox/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DeadLetterPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const jobs = await createObservabilityService(prisma).getDeadLetter(tenantSlug);

  return (
    <main className="dashboard-shell">
      <section className="glass-card mx-auto flex max-w-6xl flex-col gap-6 p-8">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">Dead letter</p>
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">Failed Jobs</h1>
        </div>
        <div className="grid gap-4">
          {jobs.map((job) => (
            <Card key={job.id}>
              <CardHeader>
                <CardDescription>{job.sourceLabel}</CardDescription>
                <CardTitle>{job.runType}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-stone-700">
                <div>Status: {job.status}</div>
                <div>Error: {job.errorMessage ?? "Unknown error"}</div>
                <div>Idempotency key: {job.idempotencyKey}</div>
                <div>Interaction: {job.interactionId ?? "n/a"}</div>
                <div>Proposal: {job.proposalId ?? "n/a"}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
