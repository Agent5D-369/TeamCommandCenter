import { createApprovalInboxService, prisma } from "@operator-inbox/db";
import { approvalActionSchema, z } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError, parseJsonBody } from "@/lib/http";

type RouteContext = {
  params: Promise<{
    proposalId: string;
  }>;
};

const approvalActionRequestSchema = approvalActionSchema
  .omit({
    proposalId: true,
    actorUserId: true,
    actorName: true
  })
  .extend({
    proposalId: z.string().optional()
  });

export async function POST(request: Request, context: RouteContext) {
  try {
    const { proposalId } = await context.params;
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, session.tenantSlug, session, ["admin", "operator", "reviewer"]);
    const service = createApprovalInboxService(prisma);
    const detail = await service.getProposalDetail(proposalId);

    if (session.allowedQueues && !session.allowedQueues.includes(detail.queue)) {
      throw new HttpError(403, "You do not have access to this proposal queue.");
    }

    const body = await parseJsonBody(request, approvalActionRequestSchema);
    const result = await service.applyAction(
      approvalActionSchema.parse({
        ...body,
        proposalId,
        actorUserId: session.userId,
        actorName: session.fullName
      })
    );

    return Response.json({
      ok: true,
      result
    });
  } catch (error) {
    return jsonError(error, "approval-inbox.action");
  }
}
