import { createServer } from "node:http";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { buildWorkerStatus } from "@operator-inbox/shared";

const runtime = getServerRuntimeConfig();

const server = createServer((request, response) => {
  if (request.url === "/healthz" || request.url === "/readyz") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify(
        buildWorkerStatus({
          appVersion: runtime.appVersion,
          appEnv: runtime.appEnv,
          releaseChannel: runtime.releaseChannel,
          demoMode: runtime.demoMode
        })
      )
    );
    return;
  }

  response.writeHead(200, { "content-type": "application/json" });
  response.end(
    JSON.stringify({
      service: "worker",
      message: "Background process scaffold is running.",
      demoMode: runtime.demoMode
    })
  );
});

server.listen(runtime.workerPort, () => {
  console.log(
    `[worker] listening on ${runtime.workerPort} (${runtime.appEnv}, ${runtime.releaseChannel})`
  );
});
