import { createRolloutControlsService, prisma } from "@operator-inbox/db";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";
import { RolloutControlsClient } from "./rollout-controls-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminRolloutPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);
  const dashboard = await createRolloutControlsService(prisma).getDashboard(tenantSlug);

  return <RolloutControlsClient initialDashboard={dashboard} />;
}
