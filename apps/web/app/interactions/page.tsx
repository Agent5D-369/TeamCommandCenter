import Link from "next/link";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { createEmailIngestionService, prisma } from "@operator-inbox/db";
import vaultInboxThreadingFixture from "../../../../fixtures/email/vault-inbox-threading.json";
import { buildVaultInboxNormalizedEmail } from "@operator-inbox/shared";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function formatDate(value: Date | string | null | undefined) {
  if (!value) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function InteractionsPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";
  const runtime = getServerRuntimeConfig();
  const service = createEmailIngestionService(prisma);

  try {
    const interactions = await service.listInteractionsForTenant(tenantSlug);

    return (
      <main className="dashboard-shell">
        <section className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="glass-card flex flex-col gap-3 p-6">
            <Badge>Interactions</Badge>
            <h1 className="text-4xl font-semibold text-stone-900">Inbound interactions</h1>
            <p className="max-w-3xl text-base text-stone-700">
              Email and Telegram capture normalize into governed `Interaction` records before any
              proposal generation.
            </p>
          </div>

          <div className="grid gap-4">
            {interactions.map((interaction) => (
              <Link href={`/interactions/${interaction.id}`} key={interaction.id}>
                {(() => {
                  const metadata =
                    interaction.metadataJson && typeof interaction.metadataJson === "object"
                      ? (interaction.metadataJson as Record<string, unknown>)
                      : {};
                  const channel = String(metadata.channel ?? "email");

                  return (
                <Card className="transition hover:-translate-y-0.5 hover:border-emerald-700">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <CardDescription>
                          {channel === "telegram"
                            ? interaction.source?.displayName ?? "Telegram Portal"
                            : interaction.mailbox?.emailAddress ?? "Vault Inbox"}
                        </CardDescription>
                        <CardTitle>{interaction.subject ?? "(no subject)"}</CardTitle>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="secondary">{channel}</Badge>
                        <Badge variant="secondary">{interaction.status}</Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-3 text-sm text-stone-700 md:grid-cols-4">
                    <div>
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">From</div>
                      <div>{interaction.profile?.displayName ?? "Unknown sender"}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Queue</div>
                      <div>{interaction.queue?.name ?? "Unassigned"}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Received</div>
                      <div>{formatDate(interaction.sourceReceivedAt)}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Artifacts</div>
                      <div>{interaction.artifacts.length}</div>
                    </div>
                    <div className="md:col-span-4">
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Preview</div>
                      <div className="line-clamp-2">{interaction.normalizedText ?? "No body text captured."}</div>
                    </div>
                  </CardContent>
                </Card>
                  );
                })()}
              </Link>
            ))}
          </div>
        </section>
      </main>
    );
  } catch (error) {
    if (!runtime.demoMode) {
      throw error;
    }

    const fixtureInteractions = vaultInboxThreadingFixture.events.map((event, index) => {
      const email = buildVaultInboxNormalizedEmail(event);

      return {
        id: `fixture-${index}`,
        subject: email.subject,
        sender: email.from.name ?? email.from.email,
        mailboxAddress: email.routedMailboxAddress,
        receivedAt: email.receivedAt,
        bodyText: email.bodyText,
        attachmentCount: email.attachments.length,
        threadKey: email.references[0] ?? email.messageId ?? email.eventId
      };
    });

    return (
      <main className="dashboard-shell">
        <section className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="glass-card flex flex-col gap-3 p-6">
            <Badge>Interactions</Badge>
            <h1 className="text-4xl font-semibold text-stone-900">Inbound interactions</h1>
            <p className="max-w-3xl text-base text-stone-700">
              Database access is unavailable, so demo fixture interactions are shown instead.
            </p>
          </div>

          <div className="grid gap-4">
            {fixtureInteractions.map((interaction) => (
              <Link href={`/interactions/${interaction.id}?tenant=${tenantSlug}`} key={interaction.id}>
                <Card>
                  <CardHeader>
                    <CardDescription>{interaction.mailboxAddress}</CardDescription>
                    <CardTitle>{interaction.subject ?? "(no subject)"}</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 text-sm text-stone-700 md:grid-cols-3">
                    <div>{interaction.sender}</div>
                    <div>{formatDate(interaction.receivedAt)}</div>
                    <div>{interaction.attachmentCount} artifacts</div>
                    <div className="md:col-span-3">{interaction.bodyText ?? "No body text captured."}</div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </main>
    );
  }
}
