import { createApprovalInboxService, prisma } from "@operator-inbox/db";
import { queueKeySchema } from "@operator-inbox/shared";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantSlug = searchParams.get("tenantSlug") ?? "quicklaunch-demo";
  const queue = queueKeySchema.parse(searchParams.get("queue") ?? "Support");

  const proposals = await createApprovalInboxService(prisma).listQueueProposals(tenantSlug, queue);

  return Response.json({
    ok: true,
    proposals
  });
}
