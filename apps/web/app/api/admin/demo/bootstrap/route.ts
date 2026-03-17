import { createDemoBootstrapService, prisma } from "@operator-inbox/db";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { telegramFixtureHarnessSchema, vaultInboxFixtureEventSchema, z } from "@operator-inbox/shared";
import telegramModesFixture from "../../../../../../../fixtures/telegram/telegram-modes.json";
import vaultInboxFixture from "../../../../../../../fixtures/email/vault-inbox-threading.json";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

const runtime = getServerRuntimeConfig();

const demoBootstrapRequestSchema = z.object({
  tenantSlug: z.string().default("quicklaunch-demo")
});

export async function POST(request: Request) {
  try {
    if (!runtime.demoMode) {
      throw new HttpError(403, "Fixture bootstrap is available only when DEMO_MODE=true.");
    }

    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    const body = await parseJsonBody(request, demoBootstrapRequestSchema);

    if (body.tenantSlug !== session.tenantSlug) {
      throw new HttpError(403, "Fixture bootstrap is limited to the active tenant session.");
    }

    await requireTenantMembership(prisma, body.tenantSlug, session, ["admin", "operator"]);

    const emailEvent = vaultInboxFixture.events[0];
    const telegramEvent = telegramModesFixture.events.find(
      (event: (typeof telegramModesFixture.events)[number]) => event.eventId === "telegram-full-001"
    );

    if (!emailEvent || !telegramEvent) {
      throw new Error("Fixture bootstrap data is incomplete.");
    }

    const result = await createDemoBootstrapService(prisma).bootstrapFixtureFlow({
      tenantSlug: body.tenantSlug,
      emailEvent: vaultInboxFixtureEventSchema.parse(emailEvent),
      telegramPayload: telegramFixtureHarnessSchema.parse({
        events: [telegramEvent]
      })
    });

    return Response.json({
      ok: true,
      result
    });
  } catch (error) {
    return jsonError(error, "admin.demo.bootstrap");
  }
}
