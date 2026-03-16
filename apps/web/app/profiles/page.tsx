import Link from "next/link";
import { createVaultService, prisma } from "@operator-inbox/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProfilesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";
  const viewerEmail = typeof params.user === "string" ? params.user : undefined;
  const q = typeof params.q === "string" ? params.q : undefined;
  const profiles = await createVaultService(prisma).listProfiles({
    tenantSlug,
    ...(viewerEmail ? { viewerEmail } : {}),
    ...(q ? { q } : {})
  });

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Vault Profiles</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Profiles view</h1>
          <p className="max-w-3xl text-stone-700">
            Profiles aggregate linked interactions, open tasks, decisions, artifacts, and curated
            memory cards. Merge suggestions are surfaced, but auto-merge is intentionally absent.
          </p>
        </div>

        <div className="grid gap-4">
          {profiles.map((profile) => (
            <Link key={profile.id} href={`/profiles/${profile.id}?tenant=${tenantSlug}${viewerEmail ? `&user=${encodeURIComponent(viewerEmail)}` : ""}`}>
              <Card className="transition hover:border-emerald-700">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardDescription>{profile.email ?? profile.telegramHandle ?? "No primary handle"}</CardDescription>
                      <CardTitle>{profile.displayName}</CardTitle>
                    </div>
                    <Badge variant={profile.mergeSuggestionCount > 0 ? "warm" : "secondary"}>
                      {profile.mergeSuggestionCount} merge suggestion{profile.mergeSuggestionCount === 1 ? "" : "s"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm text-stone-700 md:grid-cols-5">
                  <div>{profile.interactionCount} interactions</div>
                  <div>{profile.openTaskCount} open tasks</div>
                  <div>{profile.decisionCount} decisions</div>
                  <div>{profile.artifactCount} artifacts</div>
                  <div>{profile.memoryCardCount} memory cards</div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
