/**
 * What this file does: Creates the shared Prisma client used by repositories.
 * What calls it: Repository files in src/repositories/* import this singleton.
 * What it calls: PrismaClient from @prisma/client.
 * What a junior engineer would likely get wrong: Creating a new PrismaClient in every repository, which leaks connections in development.
 */
import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma = global.__prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

// ⚠️ SENIOR NOTE: Long-lived Next.js dev servers can create many clients during hot reload; the global cache avoids hard-to-debug connection churn.
