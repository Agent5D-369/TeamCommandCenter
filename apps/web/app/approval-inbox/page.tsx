import { ApprovalInboxClient } from "./approval-inbox-client";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ApprovalInboxPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  const activeQueue = typeof params.queue === "string" ? params.queue : "Support";

  return <ApprovalInboxClient tenantSlug={tenantSlug} initialQueue={activeQueue} />;
}
