import { afterEach, describe, expect, it } from "vitest";
import { getDbProvider, getDbProviderSafe } from "../src/lib/db-provider";
import { classifyDatabaseError, handleApiError } from "../src/common/filters/api-error";
import { DatabaseConfigError, getSafeEnvFlags, validateDatabaseEnv } from "../src/config/env";

describe("db-provider & classifyDatabaseError", () => {
  const originalProvider = process.env.DB_PROVIDER;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalMysqlUrl = process.env.MYSQL_DATABASE_URL;

  afterEach(() => {
    if (originalProvider === undefined) {
      delete process.env.DB_PROVIDER;
    } else {
      process.env.DB_PROVIDER = originalProvider;
    }
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalMysqlUrl === undefined) {
      delete process.env.MYSQL_DATABASE_URL;
    } else {
      process.env.MYSQL_DATABASE_URL = originalMysqlUrl;
    }
  });

  it("defaults to postgres when DB_PROVIDER is unset", () => {
    delete process.env.DB_PROVIDER;
    expect(getDbProvider()).toBe("postgres");
    expect(getDbProviderSafe()).toBe("postgres");
  });

  it("accepts mysql and postgresql aliases, rejects invalid values", () => {
    process.env.DB_PROVIDER = "mysql";
    expect(getDbProvider()).toBe("mysql");

    process.env.DB_PROVIDER = "postgresql";
    expect(getDbProvider()).toBe("postgres");

    process.env.DB_PROVIDER = "sqlite";
    expect(() => getDbProvider()).toThrow(/DB_PROVIDER/);
  });

  it("classifies duck-typed PrismaClientKnownRequestError from mysql-client", () => {
    process.env.DB_PROVIDER = "mysql";
    const err = {
      name: "PrismaClientKnownRequestError",
      code: "P2021",
      message: "The table `User` does not exist in the current database.",
    };

    const info = classifyDatabaseError(err);
    expect(info).toMatchObject({
      status: 500,
      code: "DATABASE_SCHEMA_MISMATCH",
      provider: "mysql",
      dbCode: "P2021",
    });
  });

  it("classifies PrismaClientInitializationError with 503 and provider", async () => {
    process.env.DB_PROVIDER = "postgres";
    const err = {
      name: "PrismaClientInitializationError",
      message: "Can't reach database server at `localhost:5432`",
    };

    const res = handleApiError(err);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      error: {
        code: "DATABASE_UNAVAILABLE",
        provider: "postgres",
      },
    });
  });

  it("classifies PgBouncer prepared statement error as 503 DATABASE_POOLER_ERROR", () => {
    process.env.DB_PROVIDER = "postgres";
    const err = new Error('ERROR: prepared statement "s0" already exists (42P05)');

    const info = classifyDatabaseError(err);
    expect(info).toMatchObject({
      status: 503,
      code: "DATABASE_POOLER_ERROR",
      provider: "postgres",
    });
  });

  it("classifies PrismaClientUnknownRequestError with active provider", () => {
    process.env.DB_PROVIDER = "mysql";
    const err = {
      name: "PrismaClientUnknownRequestError",
      message: "Lost connection to MySQL server during query",
    };

    const info = classifyDatabaseError(err);
    expect(info).toMatchObject({
      status: 503,
      code: "DATABASE_UNKNOWN_ERROR",
      provider: "mysql",
    });
    expect(info?.message).toContain("MySQL");
  });

  it("validates DATABASE_URL and MYSQL_DATABASE_URL schemes and exposes safe boolean flags", () => {
    process.env.DB_PROVIDER = "postgres";
    process.env.DATABASE_URL = "mysql://root@localhost:3306/db";
    expect(() => validateDatabaseEnv("postgres")).toThrow(DatabaseConfigError);

    delete process.env.DATABASE_URL;
    expect(() => validateDatabaseEnv("postgres")).toThrow(/DATABASE_URL/);

    process.env.MYSQL_DATABASE_URL = "mysql://root@localhost:3306/mygdptchinhphuoc";
    expect(validateDatabaseEnv("mysql")).toBe("mysql://root@localhost:3306/mygdptchinhphuoc");

    const flags = getSafeEnvFlags();
    expect(flags).toMatchObject({
      provider: "postgres",
      hasDatabaseUrl: false,
      hasMysqlDatabaseUrl: true,
    });
  });
});
