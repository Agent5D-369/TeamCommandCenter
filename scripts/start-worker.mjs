import { spawn } from "node:child_process";
import { waitForServices } from "./wait-for-services.mjs";

async function main() {
  await waitForServices();

  const child = spawn("pnpm", ["--filter", "@operator-inbox/worker", "exec", "tsx", "src/index.ts"], {
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32"
  });

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Failed starting worker service.");
  process.exit(1);
});
