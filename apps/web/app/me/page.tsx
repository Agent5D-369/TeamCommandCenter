import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PersonalViewPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  const viewerEmail = session.email;
  const view = await createVaultService(prisma).getPersonalView({ tenantSlug, viewerEmail });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Personal View</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">{view.viewerName}</h1>
          <p className="max-w-3xl text-stone-700">
            Personal filtered task and inbox views inside the shared tenant instance. No separate
            personal tenant or inbox is created.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Assigned tasks</CardDescription>
              <CardTitle>{view.assignedTasks.length} visible</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {view.assignedTasks.map((task) => (
                <Link key={task.id} href={`/tasks?tenant=${tenantSlug}&owner=${encodeURIComponent(viewerEmail)}`}>
                  <div className="rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{task.title}</div>
                    <div className="mt-1 text-xs text-stone-500">{task.queueName ?? "Unassigned"}</div>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Approval inbox</CardDescription>
              <CardTitle>{view.approvalInboxItems.length} proposal bundles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {view.approvalInboxItems.map((item) => (
                <Link key={item.proposalId} href={item.href}>
                  <div className="rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{item.summary}</div>
                    <div className="mt-1 text-xs text-stone-500">{item.queueKey} · risk {item.riskScore.toFixed(2)}</div>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
