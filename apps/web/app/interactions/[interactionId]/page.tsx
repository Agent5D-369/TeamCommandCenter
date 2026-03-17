import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { createEmailIngestionService, createTelegramIngestionService, prisma } from "@operator-inbox/db";
import vaultInboxThreadingFixture from "../../../../../fixtures/email/vault-inbox-threading.json";
import { buildVaultInboxNormalizedEmail } from "@operator-inbox/shared";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAppSession } from "@/lib/auth";

type Params = Promise<{ interactionId: string }>;

function formatDate(value: Date | string | null | undefined) {
  if (!value) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function InteractionDetailPage({ params }: { params: Params }) {
  await requireAppSession();
  const { interactionId } = await params;
  const runtime = getServerRuntimeConfig();
  const emailService = createEmailIngestionService(prisma);
  const telegramService = createTelegramIngestionService(prisma);

  try {
    const detail =
      (await emailService.getInteractionDetail(interactionId)) ??
      (await telegramService.getInteractionDetail(interactionId));

    if (!detail) {
      notFound();
    }

    const metadata =
      detail.interaction.metadataJson && typeof detail.interaction.metadataJson === "object"
        ? (detail.interaction.metadataJson as Record<string, unknown>)
        : {};
    const mailboxAddress =
      "mailboxAddress" in detail && typeof detail.mailboxAddress === "string"
        ? detail.mailboxAddress
        : null;
    const mailboxName =
      "mailboxName" in detail && typeof detail.mailboxName === "string"
        ? detail.mailboxName
        : null;
    const envelope =
      metadata.envelope && typeof metadata.envelope === "object"
        ? (metadata.envelope as Record<string, unknown>)
        : {};
    const threading =
      metadata.threading && typeof metadata.threading === "object"
        ? (metadata.threading as Record<string, unknown>)
        : {};
    const channel = String(metadata.channel ?? "email");

    return (
      <main className="dashboard-shell">
        <section className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="glass-card flex flex-col gap-3 p-6">
            <Badge>Interaction Detail</Badge>
            <h1 className="text-4xl font-semibold text-stone-900">
              {detail.interaction.subject ?? "(no subject)"}
            </h1>
            <p className="text-base text-stone-700">
              Normalized {channel} content, routing metadata, and captured artifacts for
              Approval-first processing.
            </p>
            <Link className="text-sm font-medium text-emerald-800" href="/interactions">
              Back to interactions
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <Card>
              <CardHeader>
                <CardDescription>
                  {channel === "telegram"
                    ? detail.sourceDisplayName ?? "Telegram Portal"
                    : mailboxAddress ?? "Vault Inbox"}
                </CardDescription>
                <CardTitle>{channel === "telegram" ? "Telegram content" : "Email content"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 text-sm text-stone-700">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">From</div>
                    <div>{detail.profileName ?? "Unknown sender"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Received</div>
                    <div>{formatDate(detail.interaction.sourceReceivedAt)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Message ID</div>
                    <div>{detail.interaction.externalMessageId ?? "Unavailable"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Thread Key</div>
                    <div>{detail.interaction.sourceThreadKey ?? "Unavailable"}</div>
                  </div>
                </div>

                <div className="rounded-2xl border border-stone-300 bg-white/75 p-4">
                  <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Body text</div>
                  <pre className="mt-3 whitespace-pre-wrap font-sans text-sm">
                    {detail.interaction.normalizedText ?? "No text body captured."}
                  </pre>
                </div>

                <div className="rounded-2xl border border-stone-300 bg-white/75 p-4">
                  <div className="text-xs uppercase tracking-[0.2em] text-stone-500">Envelope JSON</div>
                  <pre className="mt-3 overflow-x-auto text-xs">
                    {JSON.stringify(
                      {
                        envelope,
                        threading
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardDescription>Routing</CardDescription>
                  <CardTitle>Mailbox and queue</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-stone-700">
                  <div>Mailbox: {mailboxName ?? "Vault Inbox"}</div>
                  <div>Channel: {channel}</div>
                  <div>Queue: {detail.queueName ?? "Unassigned"}</div>
                  <div>Source: {detail.sourceDisplayName ?? "Email intake"}</div>
                  <div>Status: {detail.interaction.status}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardDescription>Artifacts</CardDescription>
                  <CardTitle>{detail.artifacts.length} captured</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-stone-700">
                  {detail.artifacts.map((artifact) => (
                    <div
                      className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-3"
                      key={artifact.id}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{artifact.fileName ?? artifact.kind}</span>
                        <Badge variant="secondary">{artifact.kind}</Badge>
                      </div>
                      <div className="mt-2 text-xs text-stone-600">
                        {artifact.contentType ?? "unknown"} · {artifact.sizeBytes ?? 0} bytes
                      </div>
                      <div className="mt-2 break-all text-xs text-stone-500">
                        {artifact.storageKey ?? "No storage key yet"}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>
    );
  } catch (error) {
    if (!runtime.demoMode || !interactionId.startsWith("fixture-")) {
      throw error;
    }

    const fixtureIndex = Number(interactionId.replace("fixture-", ""));
    const event = vaultInboxThreadingFixture.events[fixtureIndex];

    if (!event) {
      notFound();
    }

    const email = buildVaultInboxNormalizedEmail(event);

    return (
      <main className="dashboard-shell">
        <section className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="glass-card flex flex-col gap-3 p-6">
            <Badge>Interaction Detail</Badge>
            <h1 className="text-4xl font-semibold text-stone-900">{email.subject ?? "(no subject)"}</h1>
            <p className="text-base text-stone-700">
              Demo fixture detail because the database is unavailable in this runtime.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardDescription>{email.routedMailboxAddress}</CardDescription>
              <CardTitle>{email.from.name ?? email.from.email}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-stone-700">
              <div>Received: {formatDate(email.receivedAt)}</div>
              <div>Message ID: {email.messageId ?? "Unavailable"}</div>
              <pre className="whitespace-pre-wrap font-sans">{email.bodyText ?? "No text body captured."}</pre>
              <pre className="overflow-x-auto text-xs">{JSON.stringify(email, null, 2)}</pre>
            </CardContent>
          </Card>
        </section>
      </main>
    );
  }
}
