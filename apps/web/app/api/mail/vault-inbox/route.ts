import { createEmailIngestionService, prisma } from "@operator-inbox/db";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { vaultInboxFixtureEventSchema } from "@operator-inbox/shared";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";
import { logEvent } from "@/lib/logger";
import { enforceRateLimit, getRequestFingerprint } from "@/lib/rate-limit";

const runtime = getServerRuntimeConfig();
const intakeSecretHeader = "x-intake-secret";

export async function POST(request: Request) {
  try {
    const rateLimit = enforceRateLimit(getRequestFingerprint(request, "mail-vault-inbox"), 30, 60_000);

    if (!rateLimit.ok) {
      throw new HttpError(429, `Rate limit exceeded. Retry in ${rateLimit.retryAfterSeconds}s.`);
    }

    if (request.headers.get(intakeSecretHeader) !== runtime.intakeSharedSecret) {
      throw new HttpError(401, "Missing or invalid intake secret.");
    }

    const parsedPayload = await parseJsonBody(request, vaultInboxFixtureEventSchema);
    const payload = {
      ...parsedPayload,
      headers: parsedPayload.headers ?? {},
      message: {
        ...parsedPayload.message,
        cc: parsedPayload.message.cc ?? [],
        bcc: parsedPayload.message.bcc ?? [],
        references: parsedPayload.message.references ?? [],
        attachments:
          parsedPayload.message.attachments?.map((attachment) => ({
            ...attachment,
            isInline: attachment.isInline ?? false
          })) ?? [],
        metadata: parsedPayload.message.metadata ?? {},
        sourceIdentifiers: parsedPayload.message.sourceIdentifiers ?? {}
      }
    };
    const service = createEmailIngestionService(prisma);
    const results = await service.ingestVaultInboxFixture(payload);

    logEvent("info", "mail.vault-inbox", "Inbound email processed", {
      eventId: payload.eventId,
      resultCount: results.length
    });

    return Response.json({
      ok: true,
      persistence: "database",
      results
    });
  } catch (error) {
    return jsonError(error, "mail.vault-inbox");
  }
}
