import { createApprovalInboxService, prisma } from "@operator-inbox/db";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/http";

type RouteContext = {
  params: Promise<{
    proposalId: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { proposalId } = await context.params;
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, session.tenantSlug, session, ["admin", "operator", "reviewer"]);
    const detail = await createApprovalInboxService(prisma).getProposalDetail(proposalId);

    if (session.allowedQueues && !session.allowedQueues.includes(detail.queue)) {
      throw new HttpError(403, "You do not have access to this proposal queue.");
    }

    return Response.json({
      ok: true,
      proposal: detail
    });
  } catch (error) {
    return jsonError(error, "approval-inbox.detail");
  }
}
