export type DbProvider = "postgres" | "mysql";

const DEFAULT_PROVIDER: DbProvider = "postgres";

/** Read and validate DB_PROVIDER ("postgres" | "mysql"), defaulting to postgres. */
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

/** Read DB_PROVIDER safely without throwing on invalid values. */
export function getDbProviderSafe(): DbProvider {
  const raw = process.env.DB_PROVIDER?.trim().toLowerCase();
  return raw === "mysql" ? "mysql" : DEFAULT_PROVIDER;
}

/** Return the environment variable name storing the connection string for the provider. */
export function getDbEnvVarName(provider: DbProvider = getDbProviderSafe()): string {
  return provider === "mysql" ? "MYSQL_DATABASE_URL" : "DATABASE_URL";
}

/** Return a human-readable database display name for diagnostics and error messages. */
export function getDbDisplayName(provider: DbProvider = getDbProviderSafe()): string {
  return provider === "mysql"
    ? "MySQL (MYSQL_DATABASE_URL)"
    : "PostgreSQL (DATABASE_URL)";
}
