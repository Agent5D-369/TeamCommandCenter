import { createProposalEngineService, prisma } from "@operator-inbox/db";

export async function processProposalQueue(client = prisma, limit = 5) {
  const service = createProposalEngineService(client);
  return service.processQueuedProposalRuns(limit);
}
