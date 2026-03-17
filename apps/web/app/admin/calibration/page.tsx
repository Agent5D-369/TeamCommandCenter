import Link from "next/link";
import { createCalibrationHarnessService, prisma } from "@operator-inbox/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function metricTone(passed: boolean) {
  return passed ? "secondary" : "warm";
}

export default async function AdminCalibrationPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const providerKey =
    typeof params.provider === "string" ? params.provider : "mock-openai-compatible";
  const fixtureSet = typeof params.fixtureSet === "string" ? params.fixtureSet : undefined;
  const harness = await createCalibrationHarnessService(prisma).getHarnessView(
    tenantSlug,
    providerKey,
    fixtureSet
  );

  return (
    <main className="dashboard-shell">
      <section className="glass-card mx-auto flex max-w-6xl flex-col gap-6 p-8">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">Internal QA</p>
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">
            Golden Thread Calibration Harness
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-stone-700">
            Replay representative email and Telegram threads across provider adapters and compare
            the governed output against expected routing, proposal shape, receipt quality, and risk
            signals.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Provider replay</CardDescription>
              <CardTitle>{harness.selectedProviderKey}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 text-sm text-stone-700">
              {harness.providerDescriptors.map((descriptor) => (
                <Link
                  key={descriptor.key}
                  href={`/admin/calibration?tenant=${tenantSlug}&provider=${descriptor.key}${fixtureSet ? `&fixtureSet=${fixtureSet}` : ""}`}
                  className="rounded-full border border-stone-200 bg-white px-3 py-2"
                >
                  <span className="font-medium">{descriptor.label}</span>
                  <span className="ml-2 text-xs text-stone-500">
                    {descriptor.available ? "available" : descriptor.reason}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Fixture sets</CardDescription>
              <CardTitle>{harness.tenantName}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 text-sm text-stone-700">
              <Link
                href={`/admin/calibration?tenant=${tenantSlug}&provider=${harness.selectedProviderKey}`}
                className="rounded-full border border-stone-200 bg-white px-3 py-2"
              >
                All enabled sets
              </Link>
              {harness.fixtureSets.map((set) => (
                <Link
                  key={set.fixtureSet}
                  href={`/admin/calibration?tenant=${tenantSlug}&provider=${harness.selectedProviderKey}&fixtureSet=${set.fixtureSet}`}
                  className="rounded-full border border-stone-200 bg-white px-3 py-2"
                >
                  <span className="font-medium">{set.title}</span>
                  <span className="ml-2 text-xs text-stone-500">{set.caseCount} cases</span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4">
          {harness.results.map((result) => (
            <Card key={result.caseId}>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={result.overallPassed ? "secondary" : "warm"}>
                    {result.overallPassed ? "Pass" : "Review"}
                  </Badge>
                  <Badge>{result.channel}</Badge>
                  <Badge variant="secondary">{result.fixtureSet}</Badge>
                </div>
                <CardTitle>{result.title}</CardTitle>
                <CardDescription>
                  {result.threadLabel} · {result.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-stone-700">
                <p>{result.summary}</p>
                <div className="flex flex-wrap gap-2">
                  {result.categories.map((category) => (
                    <Badge key={category} variant="secondary">
                      {category}
                    </Badge>
                  ))}
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {Object.entries(result.comparison).map(([label, comparison]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-stone-200/80 bg-white/80 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-medium capitalize text-stone-900">
                          {label.replace(/([A-Z])/g, " $1")}
                        </span>
                        <Badge variant={metricTone(comparison.passed)}>
                          {comparison.passed ? "Match" : "Drift"}
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-500">Expected</p>
                      <pre className="overflow-auto text-xs text-stone-700">
                        {JSON.stringify(comparison.expected, null, 2)}
                      </pre>
                      <p className="mt-2 text-xs text-stone-500">Actual</p>
                      <pre className="overflow-auto text-xs text-stone-700">
                        {JSON.stringify(comparison.actual, null, 2)}
                      </pre>
                      {comparison.notes ? (
                        <p className="mt-2 text-xs text-amber-700">{comparison.notes}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
