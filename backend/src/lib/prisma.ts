import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { getDbProvider, type DbProvider } from "@/config/db-provider";
import { validateDatabaseEnv } from "@/config/env";

declare const __non_webpack_require__: NodeRequire | undefined;

type PrismaClientConstructor = new (options?: {
  log?: ("query" | "info" | "warn" | "error")[];
  datasources?: { db?: { url?: string } };
}) => PrismaClient;

const globalForPrisma = globalThis as unknown as {
  prismaByProvider: Partial<Record<DbProvider, PrismaClient>> | undefined;
};

function resolveMysqlClientEntry(): string {
  const candidates = [
    path.resolve(process.cwd(), "node_modules", ".prisma", "mysql-client"),
    path.resolve(process.cwd(), "backend", "node_modules", ".prisma", "mysql-client"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    'Chưa tìm thấy MySQL Prisma Client (node_modules/.prisma/mysql-client). Hãy chạy "npm run db:mysql:generate" trong thư mục backend.',
  );
}

function createPrismaClient(provider: DbProvider): PrismaClient {
  const log: ("error" | "warn")[] =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];
  const url = validateDatabaseEnv(provider);

  if (provider === "mysql") {
    const clientEntry = resolveMysqlClientEntry();
    const runtimeRequire =
      typeof __non_webpack_require__ === "function"
        ? __non_webpack_require__
        : createRequire(import.meta.url);
    const mysqlModule = runtimeRequire(clientEntry) as {
      PrismaClient: PrismaClientConstructor;
    };
    return new mysqlModule.PrismaClient({
      log,
      datasources: { db: { url } },
    });
  }

  return new PrismaClient({ log });
}

function getPrismaClient(): PrismaClient {
  const provider = getDbProvider();
  const cache = (globalForPrisma.prismaByProvider ??= {});
  if (!cache[provider]) {
    cache[provider] = createPrismaClient(provider);
  }
  return cache[provider]!;
}

/**
 * Proxy lazily resolves the PrismaClient matching DB_PROVIDER ("postgres" | "mysql").
 * Default is PostgreSQL (safe for Vercel/Supabase without bundling mysql-client).
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export { getDbProvider, getDbProviderSafe, getDbDisplayName, getDbEnvVarName } from "@/config/db-provider";
