import { prisma } from "@operator-inbox/db";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";
import { OpsAdminWizardClient } from "./wizard-client";

export default async function OpsAdminWizardPage({
  searchParams
}: {
  searchParams: Promise<{ tenant?: string }>;
}) {
  const session = await requireAppSession();
  const resolvedSearchParams = await searchParams;
  const tenantSlug = resolvedSearchParams.tenant ?? session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);

  return <OpsAdminWizardClient tenantSlug={tenantSlug} />;
}
