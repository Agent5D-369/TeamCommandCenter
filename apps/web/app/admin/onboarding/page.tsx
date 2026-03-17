import { prisma } from "@operator-inbox/db";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";
import { PreferencesEditorClient } from "../settings/preferences-editor-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOnboardingPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);

  return <PreferencesEditorClient tenantSlug={tenantSlug} mode="onboarding" />;
}
