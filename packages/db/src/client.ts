import { PrismaClient } from "@prisma/client";

declare global {
  var __operatorInboxPrisma__: PrismaClient | undefined;
}

export const prisma =
  globalThis.__operatorInboxPrisma__ ??
  new PrismaClient({
    log: ["warn", "error"]
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__operatorInboxPrisma__ = prisma;
}
