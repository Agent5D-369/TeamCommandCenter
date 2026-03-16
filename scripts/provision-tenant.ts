import { PrismaClient } from "@prisma/client";
import { provisionTenant } from "@operator-inbox/db";

function readArgument(name: string) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument ? argument.slice(prefix.length) : undefined;
}

async function main() {
  const tenantName = readArgument("name") ?? "QuickLaunch Bootstrap Tenant";
  const tenantSlug = readArgument("slug") ?? "quicklaunch-bootstrap";
  const adminName = readArgument("admin-name") ?? "Bootstrap Admin";
  const adminEmail = readArgument("admin-email") ?? "bootstrap-admin@quicklaunch.local";
  const emailPathSelection =
    readArgument("email-path") === "gmail_oauth_readonly" ? "gmail_oauth_readonly" : "forwarding";
  const defaultTimezone = readArgument("timezone") ?? "America/Guatemala";

  const prisma = new PrismaClient();

  try {
    const result = await provisionTenant(prisma, {
      tenantName,
      tenantSlug,
      adminName,
      adminEmail,
      defaultTimezone,
      emailPathSelection
    });

    console.log("Seeded tenant bootstrap flow");
    console.log(`Tenant: ${result.tenantSlug}`);
    console.log(`Admin: ${adminEmail}`);
    console.log(`Vault inbox: ${result.vaultInboxAddress}`);
    console.log(`Vault route: ${result.vaultInboxRoute}`);
    console.log("Next step: open /ops-admin-wizard?tenant=" + result.tenantSlug);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[tenant:provision] failed", error);
  process.exitCode = 1;
});
