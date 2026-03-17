import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type Params = Promise<{ profileId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProfileDetailPage({
  params,
  searchParams
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const tenantSlug = typeof resolvedSearch.tenant === "string" ? resolvedSearch.tenant : session.tenantSlug;
  const viewerEmail = session.email;
  const profile = await createVaultService(prisma).getProfileDetail({
    tenantSlug,
    profileId: resolvedParams.profileId,
    viewerEmail
  });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Profile Detail</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">{profile.displayName}</h1>
          <p className="max-w-3xl text-stone-700">
            Source-backed profile view with linked interactions, open tasks, decisions, artifacts,
            merge suggestions, and curated memory-card summaries.
          </p>
          <Link className="text-sm font-medium text-emerald-800" href={`/profiles?tenant=${tenantSlug}`}>
            Back to profiles
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardDescription>Linked interactions</CardDescription>
                <CardTitle>{profile.interactions.length} captured records</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                {profile.interactions.map((interaction) => (
                  <Link key={interaction.id} href={`/interactions/${interaction.id}?tenant=${tenantSlug}`} className="block rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{interaction.subject ?? "(no subject)"}</div>
                    <div className="mt-1 text-xs text-stone-500">{interaction.sourceLabel} · {interaction.queueName ?? "Unassigned"}</div>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Open tasks</CardDescription>
                <CardTitle>{profile.openTasks.length} active</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                {profile.openTasks.map((task) => (
                  <div key={task.id} className="rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{task.title}</div>
                    <div className="mt-1 text-xs text-stone-500">{task.ownerName ?? "Unassigned"} · {task.queueName ?? "Unassigned"}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardDescription>Merge suggestions</CardDescription>
                <CardTitle>Manual review only</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                {profile.mergeSuggestions.length > 0 ? profile.mergeSuggestions.map((suggestion) => (
                  <div key={suggestion.profileId} className="rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{suggestion.displayName}</div>
                    <div className="mt-1 text-xs text-stone-500">{suggestion.reason}</div>
                  </div>
                )) : <div className="rounded-2xl border border-dashed border-stone-300 p-4">No merge suggestions.</div>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Curated memory</CardDescription>
                <CardTitle>MemoryCards only</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                {profile.memoryCards.map((card) => (
                  <div key={card.id} className="rounded-2xl border border-stone-200 bg-white/70 px-4 py-4">
                    <div className="font-medium">{card.title}</div>
                    <div className="mt-2">{card.body}</div>
                  </div>
                ))}
                {profile.memoryCardStub ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 p-4">
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Generation stub</div>
                    <div className="mt-2 font-medium">{profile.memoryCardStub.title}</div>
                    <div className="mt-2">{profile.memoryCardStub.body}</div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </main>
  );
}
