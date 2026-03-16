import { createServer } from "node:http";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { prisma } from "@operator-inbox/db";
import { buildWorkerStatus } from "@operator-inbox/shared";
import { processProposalQueue } from "./proposal-queue";

const runtime = getServerRuntimeConfig();
let proposalRunsProcessed = 0;
let lastProposalRunAt: string | null = null;
let lastError: string | null = null;
let queueTimer: NodeJS.Timeout | null = null;

async function tickProposalQueue() {
  try {
    const processed = await processProposalQueue(prisma);

    if (processed.length > 0) {
      proposalRunsProcessed += processed.length;
      lastProposalRunAt = new Date().toISOString();
    }

    lastError = null;
  } catch (error) {
    lastError = error instanceof Error ? error.message : "Unknown queue processing error";
  }
}

const server = createServer((request, response) => {
  if (request.url === "/healthz" || request.url === "/readyz") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify(
        buildWorkerStatus({
          appVersion: runtime.appVersion,
          appEnv: runtime.appEnv,
          releaseChannel: runtime.releaseChannel,
          demoMode: runtime.demoMode,
          proposalRunsProcessed,
          lastProposalRunAt,
          lastError
        })
      )
    );
    return;
  }

  response.writeHead(200, { "content-type": "application/json" });
  response.end(
    JSON.stringify({
      service: "worker",
      message: "Background proposal engine worker is running.",
      demoMode: runtime.demoMode,
      proposalRunsProcessed,
      lastProposalRunAt,
      lastError
    })
  );
});

server.listen(runtime.workerPort, () => {
  console.log(
    `[worker] listening on ${runtime.workerPort} (${runtime.appEnv}, ${runtime.releaseChannel})`
  );
});

void tickProposalQueue();
queueTimer = setInterval(() => {
  void tickProposalQueue();
}, 5_000);

process.on("SIGINT", async () => {
  if (queueTimer) {
    clearInterval(queueTimer);
  }
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  if (queueTimer) {
    clearInterval(queueTimer);
  }
  await prisma.$disconnect();
  process.exit(0);
});
