import { createObservabilityService, prisma } from "@operator-inbox/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TrashPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const trash = await createObservabilityService(prisma).getTrash(tenantSlug);

  return (
    <main className="dashboard-shell">
      <section className="glass-card mx-auto flex max-w-6xl flex-col gap-6 p-8">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-stone-500">Soft delete</p>
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">Trash</h1>
          <p className="max-w-3xl text-sm leading-6 text-stone-700">
            Productized soft-delete scaffolding for operator recovery and support review.
          </p>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Tasks</CardDescription>
              <CardTitle>{trash.tasks.length} deleted</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-stone-700">
              {trash.tasks.map((task) => (
                <div key={task.id}>{task.title}</div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Profiles</CardDescription>
              <CardTitle>{trash.profiles.length} deleted</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-stone-700">
              {trash.profiles.map((profile) => (
                <div key={profile.id}>{profile.displayName}</div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Proposals</CardDescription>
              <CardTitle>{trash.proposals.length} deleted</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-stone-700">
              {trash.proposals.map((proposal) => (
                <div key={proposal.id}>{proposal.summary}</div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Draft replies</CardDescription>
              <CardTitle>{trash.draftReplies.length} deleted</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-stone-700">
              {trash.draftReplies.map((draftReply) => (
                <div key={draftReply.id}>{draftReply.subject ?? "No subject"}</div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
