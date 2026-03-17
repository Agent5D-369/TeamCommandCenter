import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function value(input: string | string[] | undefined) {
  return typeof input === "string" ? input : undefined;
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = value(params.tenant) ?? session.tenantSlug;
  const viewerEmail = session.email;
  const q = value(params.q) ?? "";
  const kind = value(params.kind) as
    | "all"
    | "profile"
    | "project"
    | "interaction"
    | "task"
    | "decision"
    | "artifact"
    | "receipt"
    | undefined;
  const resolvedResults = await createVaultService(prisma).search({
    tenantSlug,
    viewerEmail,
    q,
    ...(kind ? { kind } : {})
  });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Vault Search</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Search</h1>
          <p className="max-w-3xl text-stone-700">
            Structured and full-text search across profiles, projects, interactions, tasks,
            decisions, artifacts, and receipts. No broad vector search over all raw content in v1.
          </p>
          <div className="flex flex-wrap gap-3 text-sm text-emerald-800">
            <Link href={`/search?tenant=${tenantSlug}&q=Jordan`}>Jordan</Link>
            <Link href={`/search?tenant=${tenantSlug}&q=export`}>export</Link>
            <Link href={`/search?tenant=${tenantSlug}&q=rollout&kind=task`}>rollout tasks</Link>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Query</CardDescription>
            <CardTitle>{resolvedResults.query || "No query provided"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {resolvedResults.results.map((result) => (
              <Link
                data-testid={`search-result-${result.kind}-${result.id}`}
                key={`${result.kind}-${result.id}`}
                href={result.href}
              >
                <div className="rounded-2xl border border-stone-200 bg-white/75 px-5 py-5 transition hover:border-emerald-700/40">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-lg font-semibold text-stone-900">{result.title}</div>
                      <div className="mt-1 text-sm text-stone-600">
                        {result.subtitle ?? "No subtitle"}{result.queueName ? ` · ${result.queueName}` : ""}
                      </div>
                    </div>
                    <Badge variant="secondary">{result.kind}</Badge>
                  </div>
                  <div className="mt-3 text-sm text-stone-700">{result.snippet ?? "No snippet available."}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
