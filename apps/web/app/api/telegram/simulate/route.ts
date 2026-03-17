import { createTelegramIngestionService, prisma } from "@operator-inbox/db";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { telegramFixtureHarnessSchema } from "@operator-inbox/shared";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";
import { logEvent } from "@/lib/logger";
import { enforceRateLimit, getRequestFingerprint } from "@/lib/rate-limit";

const runtime = getServerRuntimeConfig();
const intakeSecretHeader = "x-intake-secret";

export async function POST(request: Request) {
  try {
    const rateLimit = enforceRateLimit(getRequestFingerprint(request, "telegram-simulate"), 30, 60_000);

    if (!rateLimit.ok) {
      throw new HttpError(429, `Rate limit exceeded. Retry in ${rateLimit.retryAfterSeconds}s.`);
    }

    if (request.headers.get(intakeSecretHeader) !== runtime.intakeSharedSecret) {
      throw new HttpError(401, "Missing or invalid intake secret.");
    }

    const payload = await parseJsonBody(request, telegramFixtureHarnessSchema);
    const results = await createTelegramIngestionService(prisma).ingestFixture(payload);

    logEvent("info", "telegram.simulate", "Telegram fixture processed", {
      eventCount: payload.events.length,
      resultCount: results.length
    });

    return Response.json({
      ok: true,
      persistence: "database",
      results
    });
  } catch (error) {
    return jsonError(error, "telegram.simulate");
  }
}
