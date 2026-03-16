import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createEmailIngestionService, prisma } from "../packages/db/src/index.ts";

function readArgument(name: string) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument ? argument.slice(prefix.length) : undefined;
}

async function main() {
  const provider = readArgument("provider") ?? "vault";
  const fixturePath =
    readArgument("fixture") ??
    (provider === "gmail"
      ? "fixtures/email/gmail-readonly-simulator.json"
      : "fixtures/email/vault-inbox-threading.json");
  const service = createEmailIngestionService(prisma);

  try {
    const fixture = JSON.parse(await readFile(resolve(fixturePath), "utf8")) as Record<string, unknown>;

    if (provider === "gmail") {
      const results = await service.ingestGmailReadonlyFixture(fixture as never);

      console.log("Simulated Gmail read-only intake");
      for (const result of results) {
        console.log(
          `${result.duplicate ? "SKIP" : "INGEST"} ${result.interaction.subject ?? "(no subject)"} -> ${result.interactionId}`
        );
      }

      return;
    }

    const events = Array.isArray(fixture.events) ? fixture.events : [];
    console.log("Simulated Vault Inbox intake");

    for (const event of events) {
      const [result] = await service.ingestVaultInboxFixture(event as never);
      console.log(
        `${result.duplicate ? "SKIP" : "INGEST"} ${result.interaction.subject ?? "(no subject)"} | thread=${result.threadKey} | interaction=${result.interactionId}`
      );
    }

    const interactions = await service.listInteractionsForTenant("quicklaunch-demo");
    const latest = interactions[0];

    if (latest) {
      console.log("Latest interaction");
      console.log(`- subject: ${latest.subject ?? "(no subject)"}`);
      console.log(`- inbound event: ${latest.inboundEventKey}`);
      console.log(`- thread key: ${latest.sourceThreadKey ?? "(none)"}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[mail:simulate] failed", error);
  process.exitCode = 1;
});
