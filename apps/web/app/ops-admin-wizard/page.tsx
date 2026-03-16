import { OpsAdminWizardClient } from "./wizard-client";

export default async function OpsAdminWizardPage({
  searchParams
}: {
  searchParams: Promise<{ tenant?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const tenantSlug = resolvedSearchParams.tenant ?? "quicklaunch-demo";

  return <OpsAdminWizardClient tenantSlug={tenantSlug} />;
}
