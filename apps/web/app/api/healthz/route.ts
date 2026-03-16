import { getPublicRuntimeConfig, getServerRuntimeConfig } from "@operator-inbox/config";

export function GET() {
  const publicRuntime = getPublicRuntimeConfig();
  const serverRuntime = getServerRuntimeConfig();

  return Response.json({
    ok: true,
    service: "web",
    appName: publicRuntime.appName,
    phaseLabel: publicRuntime.phaseLabel,
    appVersion: publicRuntime.appVersion,
    releaseChannel: publicRuntime.releaseChannel,
    demoMode: serverRuntime.demoMode
  });
}
