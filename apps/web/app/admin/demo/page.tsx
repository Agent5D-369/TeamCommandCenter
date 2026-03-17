import { getServerRuntimeConfig } from "@operator-inbox/config";
import { prisma } from "@operator-inbox/db";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";
import { DemoBootstrapClient } from "./demo-bootstrap-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminDemoPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  const runtime = getServerRuntimeConfig();
  await requireTenantMembership(prisma, tenantSlug, session, ["admin", "operator"]);

  return <DemoBootstrapClient tenantSlug={tenantSlug} demoMode={runtime.demoMode} />;
}
