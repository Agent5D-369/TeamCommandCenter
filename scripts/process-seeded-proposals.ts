import { createProposalEngineService, prisma } from "../packages/db/src/index.ts";

function readArgument(name: string) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument ? argument.slice(prefix.length) : undefined;
}

async function main() {
  const tenantSlug = readArgument("tenant") ?? "quicklaunch-demo";
  const service = createProposalEngineService(prisma);

  try {
    const generated = await service.processSeededInteractionsForTenant(tenantSlug);

    console.log(`Processed seeded interactions for ${tenantSlug}`);

    for (const result of generated) {
      console.log(`Proposal: ${result.proposal.id}`);
      console.log(`Summary: ${result.proposal.summary}`);
      console.log(`Risk score: ${result.proposal.riskScore}`);
      console.log(`Receipts: ${result.providerOutput.receipts.length}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[proposal:process-seeded] failed", error);
  process.exitCode = 1;
});
