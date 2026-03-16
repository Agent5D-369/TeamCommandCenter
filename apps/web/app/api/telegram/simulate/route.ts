import { createTelegramIngestionService, prisma } from "@operator-inbox/db";
import { telegramFixtureHarnessSchema } from "@operator-inbox/shared";
import { getServerRuntimeConfig } from "@operator-inbox/config";

const runtime = getServerRuntimeConfig();

export async function POST(request: Request) {
  const payload = telegramFixtureHarnessSchema.parse(await request.json());

  try {
    const results = await createTelegramIngestionService(prisma).ingestFixture(payload);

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
          message: error instanceof Error ? error.message : "Telegram simulation failed."
        },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      persistence: "demo-fallback",
      results: payload.events.map((event) => ({
        eventKey: `telegram:${event.sourceMode}:${event.eventId}`,
        interactionId: null,
        sourceId: null,
        queueId: null,
        duplicate: false
      }))
    });
  }
}
