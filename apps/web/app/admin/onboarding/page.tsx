import { PreferencesEditorClient } from "../settings/preferences-editor-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOnboardingPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";

  return <PreferencesEditorClient tenantSlug={tenantSlug} mode="onboarding" />;
}
