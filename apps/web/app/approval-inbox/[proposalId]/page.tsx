import { ProposalDetailClient } from "./proposal-detail-client";
import { requireAppSession } from "@/lib/auth";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Params = Promise<{ proposalId: string }>;

export default async function ApprovalInboxDetailPage({
  params,
  searchParams
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const session = await requireAppSession();
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const tenantSlug =
    typeof resolvedSearchParams.tenant === "string"
      ? resolvedSearchParams.tenant
      : session.tenantSlug;

  return <ProposalDetailClient proposalId={resolvedParams.proposalId} tenantSlug={tenantSlug} />;
}
