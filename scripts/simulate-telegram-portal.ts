import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createTelegramIngestionService, prisma } from "../packages/db/src/index.ts";

function readArgument(name: string) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument ? argument.slice(prefix.length) : undefined;
}

async function main() {
  const fixturePath = readArgument("fixture") ?? "fixtures/telegram/telegram-modes.json";
  const fixture = JSON.parse(await readFile(resolve(fixturePath), "utf8")) as unknown;
  const service = createTelegramIngestionService(prisma);

  try {
    const results = await service.ingestFixture(fixture);

    console.log("Simulated Telegram Portal intake");

    for (const result of results) {
      console.log(
        [
          result.botResponse?.style ?? "silent",
          result.eventKey,
          result.interactionId ?? "no-interaction",
          result.queueId ?? "no-queue"
        ].join(" | ")
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[telegram:simulate] failed", error);
  process.exitCode = 1;
});
