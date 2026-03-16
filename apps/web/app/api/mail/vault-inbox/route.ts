import { createEmailIngestionService, prisma } from "@operator-inbox/db";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { vaultInboxFixtureEventSchema } from "@operator-inbox/shared";

const runtime = getServerRuntimeConfig();

export async function POST(request: Request) {
  const payload = vaultInboxFixtureEventSchema.parse(await request.json());
  const service = createEmailIngestionService(prisma);

  try {
    const results = await service.ingestVaultInboxFixture(payload);

    return Response.json({
      ok: true,
      persistence: "database",
      results
    });
  } catch (error) {
    if (!runtime.demoMode) {
      return Response.json(
        {
          ok: false,
          message: error instanceof Error ? error.message : "Vault Inbox ingestion failed."
        },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      persistence: "demo-preview",
      results: [
        {
          eventKey: `email:vault_inbox:${payload.eventId}`,
          interactionId: "demo-preview",
          mailboxAddress: payload.routedMailboxAddress,
          threadKey: payload.message.references[0] ?? payload.message.messageId ?? payload.eventId,
          duplicate: false
        }
      ]
    });
  }
}
