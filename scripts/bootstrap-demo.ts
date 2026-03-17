import { prisma, createDemoBootstrapService } from "@operator-inbox/db";
import telegramModesFixture from "../fixtures/telegram/telegram-modes.json";
import vaultInboxFixture from "../fixtures/email/vault-inbox-threading.json";

async function main() {
  const emailEvent = vaultInboxFixture.events[0];
  const telegramEvent = telegramModesFixture.events.find((event) => event.eventId === "telegram-full-001");

  if (!emailEvent || !telegramEvent) {
    throw new Error("Demo fixtures are incomplete.");
  }

  const result = await createDemoBootstrapService(prisma).bootstrapFixtureFlow({
    tenantSlug: "quicklaunch-demo",
    emailEvent,
    telegramPayload: {
      events: [telegramEvent]
    }
  });

  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error("[demo:bootstrap] failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
