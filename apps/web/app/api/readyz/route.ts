import { getServerRuntimeConfig } from "@operator-inbox/config";

export function GET() {
  const runtime = getServerRuntimeConfig();

  return Response.json({
    ok: true,
    service: "web",
    appEnv: runtime.appEnv,
    checks: {
      databaseUrlConfigured: Boolean(runtime.databaseUrl),
      redisUrlConfigured: Boolean(runtime.redisUrl)
    }
  });
}
