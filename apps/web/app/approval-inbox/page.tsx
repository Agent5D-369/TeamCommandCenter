import { ApprovalInboxClient } from "./approval-inbox-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ApprovalInboxPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";
  const activeQueue = typeof params.queue === "string" ? params.queue : "Support";

  return <ApprovalInboxClient tenantSlug={tenantSlug} initialQueue={activeQueue} />;
}
