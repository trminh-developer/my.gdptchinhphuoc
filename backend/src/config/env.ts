import { z } from "zod";
import {
  getDbEnvVarName,
  getDbProvider,
  getDbProviderSafe,
  type DbProvider,
} from "@/lib/db-provider";

export class DatabaseConfigError extends Error {
  code: string;
  provider: DbProvider;

  constructor(message: string, provider: DbProvider, code = "DATABASE_CONFIG_ERROR") {
    super(message);
    this.name = "DatabaseConfigError";
    this.code = code;
    this.provider = provider;
  }
}

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (v) => v.startsWith("postgres://") || v.startsWith("postgresql://"),
    "DATABASE_URL phải bắt đầu bằng postgres:// hoặc postgresql://",
  );

const mysqlUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (v) => v.startsWith("mysql://"),
    "MYSQL_DATABASE_URL phải bắt đầu bằng mysql://",
  );

const optionalEnvSchema = z.object({
  JWT_SECRET: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
});

export function validateDatabaseEnv(provider: DbProvider = getDbProvider()): string {
  const envName = getDbEnvVarName(provider);
  const rawUrl = process.env[envName]?.trim();

  if (!rawUrl) {
    throw new DatabaseConfigError(
      `Thiếu biến môi trường ${envName} cho DB_PROVIDER="${provider}".`,
      provider,
    );
  }

  const schema = provider === "mysql" ? mysqlUrlSchema : postgresUrlSchema;
  const parsed = schema.safeParse(rawUrl);
  if (!parsed.success) {
    const reason = parsed.error.issues[0]?.message ?? `${envName} sai định dạng URL.`;
    throw new DatabaseConfigError(
      `Cấu hình ${envName} không hợp lệ: ${reason}`,
      provider,
    );
  }

  optionalEnvSchema.parse(process.env);
  return parsed.data;
}

export function getSafeEnvFlags() {
  return {
    provider: getDbProviderSafe(),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    hasDirectUrl: Boolean(process.env.DIRECT_URL?.trim()),
    hasMysqlDatabaseUrl: Boolean(process.env.MYSQL_DATABASE_URL?.trim()),
    hasJwtSecret: Boolean(process.env.JWT_SECRET?.trim()),
    hasCorsOrigin: Boolean(process.env.CORS_ORIGIN?.trim()),
  };
}
