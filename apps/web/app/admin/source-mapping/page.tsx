import { SourceMappingClient } from "./source-mapping-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SourceMappingPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";

  return <SourceMappingClient tenantSlug={tenantSlug} />;
}
