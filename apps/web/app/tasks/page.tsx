import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function searchValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = searchValue(params.tenant) ?? session.tenantSlug;
  const viewerEmail = session.email;
  const tasks = await createVaultService(prisma).listTasks({
    tenantSlug,
    viewerEmail,
    ...(searchValue(params.queue) ? { queue: searchValue(params.queue) } : {}),
    ...(searchValue(params.owner) ? { ownerEmail: searchValue(params.owner) } : {}),
    ...(searchValue(params.due)
      ? {
          due: searchValue(params.due) as "overdue" | "today" | "upcoming" | "none"
        }
      : {}),
    ...(searchValue(params.status) ? { status: searchValue(params.status) } : {}),
    ...(searchValue(params.source)
      ? { source: searchValue(params.source) as "email" | "telegram" }
      : {})
  });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Vault Tasks</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Tasks dashboard</h1>
          <p className="max-w-3xl text-stone-700">
            Filter operational work by queue, owner, due date, status, and source while preserving
            the interaction and receipt chain behind each task.
          </p>
          <div className="flex flex-wrap gap-3 text-sm text-emerald-800">
            <Link href={`/tasks?tenant=${tenantSlug}`}>All</Link>
            <Link href={`/tasks?tenant=${tenantSlug}&queue=Support`}>Support</Link>
            <Link href={`/tasks?tenant=${tenantSlug}&owner=${encodeURIComponent(session.email)}`}>My tasks</Link>
            <Link href={`/tasks?tenant=${tenantSlug}&due=overdue`}>Overdue</Link>
          </div>
        </div>

        <div className="grid gap-4">
          {tasks.map((task) => (
            <Card data-testid={`task-card-${task.id}`} key={task.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardDescription>{task.queueName ?? "Unassigned queue"}</CardDescription>
                    <CardTitle>{task.title}</CardTitle>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{task.status}</Badge>
                    <Badge variant="secondary">{task.sourceKind ?? "manual"}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm text-stone-700 lg:grid-cols-[1fr_300px]">
                <div className="space-y-3">
                  <div>{task.description ?? "No description provided."}</div>
                  <div className="flex flex-wrap gap-4 text-xs uppercase tracking-[0.2em] text-stone-500">
                    <span>Owner: {task.ownerName ?? "Unassigned"}</span>
                    <span>Due: {task.dueAt ? new Date(task.dueAt).toLocaleDateString() : "None"}</span>
                    <span>Project: {task.projectName ?? "Ops Inbox"}</span>
                  </div>
                  <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Origin</div>
                    <div className="mt-2">
                      {task.interactionId ? (
                        <Link
                          className="font-medium text-emerald-800"
                          href={`/interactions/${task.interactionId}?tenant=${tenantSlug}`}
                        >
                          {task.interactionSubject ?? task.interactionId}
                        </Link>
                      ) : (
                        "No linked interaction"
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Receipts</div>
                    <div className="mt-3 space-y-3">
                      {task.receiptChain.length > 0 ? (
                        task.receiptChain.map((receipt) => (
                          <div key={receipt.receiptId} className="rounded-xl border border-stone-200 px-3 py-3">
                            <div className="text-xs text-stone-500">{receipt.receiptId}</div>
                            <div className="mt-1">{receipt.sourceExcerpt ?? "No excerpt"}</div>
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-stone-500">No receipt chain attached.</div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
