import { createApprovalInboxService, prisma } from "@operator-inbox/db";
import { queueKeySchema } from "@operator-inbox/shared";
import { getSessionFromRequest, requireTenantMembership } from "@/lib/auth";
import { HttpError, jsonError } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
    const queue = queueKeySchema.parse(searchParams.get("queue") ?? "Support");
    const session = getSessionFromRequest(request);

    if (!session) {
      throw new HttpError(401, "Authentication required.");
    }

    await requireTenantMembership(prisma, tenantSlug, session, ["admin", "operator", "reviewer"]);

    if (session.allowedQueues && !session.allowedQueues.includes(queue)) {
      throw new HttpError(403, "You do not have access to this queue.");
    }

    const proposals = await createApprovalInboxService(prisma).listQueueProposals(tenantSlug, queue);

    return Response.json({
      ok: true,
      proposals
    });
  } catch (error) {
    return jsonError(error, "approval-inbox.list");
  }
}
