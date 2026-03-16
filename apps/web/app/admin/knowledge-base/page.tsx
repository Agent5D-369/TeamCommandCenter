import { KnowledgeBaseClient } from "./knowledge-base-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function KnowledgeBasePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";

  return <KnowledgeBaseClient tenantSlug={tenantSlug} />;
}
