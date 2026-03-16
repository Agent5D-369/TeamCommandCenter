import { getDemoDashboardSnapshot } from "@operator-inbox/shared";
import { getServerRuntimeConfig } from "@operator-inbox/config";

const runtime = getServerRuntimeConfig();

console.log(
  JSON.stringify(
    {
      seeded: runtime.seedDemoMode,
      snapshot: getDemoDashboardSnapshot(runtime.demoMode)
    },
    null,
    2
  )
);
