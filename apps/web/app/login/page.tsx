import { LoginForm } from "./login-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const tenantSlug = typeof params.tenant === "string" ? params.tenant : "quicklaunch-demo";
  const next =
    typeof params.next === "string" && params.next.startsWith("/") ? params.next : "/";

  return <LoginForm tenantSlug={tenantSlug} next={next} />;
}
