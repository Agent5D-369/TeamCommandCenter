import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function value(input: string | string[] | undefined) {
  return typeof input === "string" ? input : undefined;
}

export default async function DecisionsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = value(params.tenant) ?? session.tenantSlug;
  const decisions = await createVaultService(prisma).listDecisions({
    tenantSlug,
    viewerEmail: session.email,
    ...(value(params.queue) ? { queue: value(params.queue) } : {})
  });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Vault Decisions</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Decisions dashboard</h1>
          <p className="max-w-3xl text-stone-700">
            Approved decisions stay source-backed, reviewable, and linked to the interaction and
            receipt chain that justified them.
          </p>
        </div>

        <div className="grid gap-4">
          {decisions.map((decision) => (
            <Card key={decision.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardDescription>{decision.queueName ?? "Unassigned queue"}</CardDescription>
                    <CardTitle>{decision.wording}</CardTitle>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{decision.sourceKind ?? "manual"}</Badge>
                    <Badge variant="secondary">{decision.approvalState ?? "recorded"}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm text-stone-700 lg:grid-cols-[1fr_320px]">
                <div className="space-y-3">
                  <div>Confidence: {(decision.confidence * 100).toFixed(0)}%</div>
                  <div>
                    Interaction:{" "}
                    {decision.interactionId ? (
                      <Link
                        className="font-medium text-emerald-800"
                        href={`/interactions/${decision.interactionId}?tenant=${tenantSlug}`}
                      >
                        {decision.interactionSubject ?? decision.interactionId}
                      </Link>
                    ) : (
                      "Not linked"
                    )}
                  </div>
                  <div>Approved by: {decision.approvedByName ?? "Not recorded"}</div>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                  <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Evidence</div>
                  <div className="mt-2">{decision.receipt?.sourceExcerpt ?? "No receipt attached."}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
