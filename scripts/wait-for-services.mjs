import net from "node:net";

function parseEndpoint(url, fallbackPort) {
  if (!url) {
    return null;
  }

  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || fallbackPort)
  };
}

function waitForEndpoint(endpoint, label, timeoutMs) {
  if (!endpoint) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const start = Date.now();

    const attempt = () => {
      const socket = net.createConnection(endpoint.port, endpoint.host);

      socket.once("connect", () => {
        socket.end();
        resolve();
      });

      socket.once("error", () => {
        socket.destroy();

        if (Date.now() - start >= timeoutMs) {
          reject(new Error(`Timed out waiting for ${label} at ${endpoint.host}:${endpoint.port}.`));
          return;
        }

        setTimeout(attempt, 1000);
      });
    };

    attempt();
  });
}

export async function waitForServices() {
  if (process.env.SKIP_DEPENDENCY_WAIT === "true") {
    return;
  }

  const timeoutMs = Number(process.env.WAIT_FOR_TIMEOUT_MS ?? 60_000);
  const databaseEndpoint = parseEndpoint(process.env.DATABASE_URL, 5432);
  const redisEndpoint = parseEndpoint(process.env.REDIS_URL, 6379);

  await waitForEndpoint(databaseEndpoint, "postgres", timeoutMs);
  await waitForEndpoint(redisEndpoint, "redis", timeoutMs);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  waitForServices().catch((error) => {
    console.error(error instanceof Error ? error.message : "Failed waiting for services.");
    process.exit(1);
  });
}
