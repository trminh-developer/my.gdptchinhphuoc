export type DbProvider = "postgres" | "mysql";

const DEFAULT_PROVIDER: DbProvider = "postgres";

export function getDbProvider(): DbProvider {
  const raw = process.env.DB_PROVIDER?.trim().toLowerCase();
  if (!raw || raw === "postgres" || raw === "postgresql") {
    return DEFAULT_PROVIDER;
  }
  if (raw === "mysql") {
    return "mysql";
  }
  throw new Error(
    `Giá trị DB_PROVIDER không hợp lệ: "${process.env.DB_PROVIDER}". Chỉ hỗ trợ "postgres" hoặc "mysql".`,
  );
}

export function getDbProviderSafe(): DbProvider {
  const raw = process.env.DB_PROVIDER?.trim().toLowerCase();
  return raw === "mysql" ? "mysql" : DEFAULT_PROVIDER;
}

export function getDbEnvVarName(provider: DbProvider = getDbProviderSafe()): string {
  return provider === "mysql" ? "MYSQL_DATABASE_URL" : "DATABASE_URL";
}

export function getDbDisplayName(provider: DbProvider = getDbProviderSafe()): string {
  return provider === "mysql"
    ? "MySQL (MYSQL_DATABASE_URL)"
    : "PostgreSQL (DATABASE_URL)";
}
