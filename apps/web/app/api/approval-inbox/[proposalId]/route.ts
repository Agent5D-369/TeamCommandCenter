import { createApprovalInboxService, prisma } from "@operator-inbox/db";

type RouteContext = {
  params: Promise<{
    proposalId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { proposalId } = await context.params;
  const detail = await createApprovalInboxService(prisma).getProposalDetail(proposalId);

  return Response.json({
    ok: true,
    proposal: detail
  });
}
