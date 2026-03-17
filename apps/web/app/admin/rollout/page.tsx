import { createRolloutControlsService, prisma } from "@operator-inbox/db";
import { RolloutControlsClient } from "./rollout-controls-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminRolloutPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";
  const dashboard = await createRolloutControlsService(prisma).getDashboard(tenantSlug);

  return <RolloutControlsClient initialDashboard={dashboard} />;
}
