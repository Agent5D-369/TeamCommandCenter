import { createApprovalInboxService, prisma } from "@operator-inbox/db";
import { approvalActionSchema } from "@operator-inbox/shared";

type RouteContext = {
  params: Promise<{
    proposalId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { proposalId } = await context.params;
  const body = approvalActionSchema.parse({
    ...(await request.json()),
    proposalId
  });
  const result = await createApprovalInboxService(prisma).applyAction(body);

  return Response.json({
    ok: true,
    result
  });
}
