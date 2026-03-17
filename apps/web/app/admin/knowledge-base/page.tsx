import { prisma } from "@operator-inbox/db";
import { requireAppSession, requireTenantMembership } from "@/lib/auth";
import { KnowledgeBaseClient } from "./knowledge-base-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function KnowledgeBasePage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireAppSession();
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : session.tenantSlug;
  await requireTenantMembership(prisma, tenantSlug, session, ["admin"]);

  return <KnowledgeBaseClient tenantSlug={tenantSlug} />;
}
