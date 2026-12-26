import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import {
  getDbDisplayName,
  getDbEnvVarName,
  getDbProviderSafe,
  type DbProvider,
} from "@/config/db-provider";
import { DatabaseConfigError } from "@/config/env";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = "API_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

const DB_UNAVAILABLE_CODES = new Set(["P1001", "P1002", "P1003", "P1017", "P2024"]);
const DB_AUTH_CODES = new Set(["P1000", "P1010"]);
const DB_SCHEMA_CODES = new Set(["P2021", "P2022"]);

export interface DbErrorInfo {
  status: number;
  code: string;
  provider: DbProvider;
  dbCode?: string;
  message: string;
  hint?: string;
}

function getErrorMeta(error: unknown): {
  name: string;
  code?: string;
  message: string;
} {
  if (typeof error !== "object" || error === null) {
    return { name: "", message: String(error ?? "") };
  }
  const err = error as { name?: unknown; code?: unknown; message?: unknown };
  return {
    name: typeof err.name === "string" ? err.name : "",
    code: typeof err.code === "string" ? err.code : undefined,
    message: typeof err.message === "string" ? err.message : "",
  };
}

function getConnectionHint(provider: DbProvider): string {
  if (provider === "mysql") {
    return "Kiểm tra XAMPP MySQL (localhost:3306) và biến MYSQL_DATABASE_URL.";
  }
  return "Kiểm tra PostgreSQL/Docker (localhost:5432, lệnh: docker compose up -d) hoặc DATABASE_URL trên Vercel/Supabase.";
}

function isDatabaseConfigFailure(
  error: unknown,
  name: string,
  message: string,
): boolean {
  return (
    error instanceof DatabaseConfigError ||
    name === "DatabaseConfigError" ||
    message.includes("Chưa tìm thấy MySQL Prisma Client") ||
    message.includes("MYSQL_DATABASE_URL") ||
    message.includes("DB_PROVIDER không hợp lệ")
  );
}

function classifyKnownPrismaCode(
  code: string,
  provider: DbProvider,
  dbLabel: string,
  envName: string,
): DbErrorInfo | null {
  if (code === "P2002") {
    return {
      status: 409,
      code: "DUPLICATE_ENTRY",
      provider,
      dbCode: code,
      message: "Dữ liệu đã tồn tại (trùng mã hoặc khóa duy nhất).",
    };
  }
  if (code === "P2025") {
    return {
      status: 404,
      code: "NOT_FOUND",
      provider,
      dbCode: code,
      message: "Không tìm thấy bản ghi yêu cầu.",
    };
  }
  if (code === "P2003") {
    return {
      status: 409,
      code: "FOREIGN_KEY_CONSTRAINT",
      provider,
      dbCode: code,
      message: "Không thể thao tác vì dữ liệu đang được liên kết ở bảng khác.",
    };
  }
  if (DB_SCHEMA_CODES.has(code)) {
    return {
      status: 500,
      code: "DATABASE_SCHEMA_MISMATCH",
      provider,
      dbCode: code,
      message: `Cấu trúc bảng/cột trên ${dbLabel} chưa khớp với Prisma schema (${code}).`,
      hint:
        provider === "mysql"
          ? "Kiểm tra schema.mysql.prisma hoặc chạy: npm run db:mysql:push"
          : "Kiểm tra schema.prisma hoặc chạy: npm run db:push",
    };
  }
  if (DB_AUTH_CODES.has(code)) {
    return {
      status: 503,
      code: "DATABASE_AUTH_FAILED",
      provider,
      dbCode: code,
      message: `Xác thực thất bại khi kết nối ${dbLabel} (${code}).`,
      hint: `Kiểm tra user/password trong ${envName}.`,
    };
  }
  if (DB_UNAVAILABLE_CODES.has(code)) {
    return {
      status: 503,
      code: "DATABASE_UNAVAILABLE",
      provider,
      dbCode: code,
      message: `Không thể kết nối tới ${dbLabel} (${code}).`,
      hint: getConnectionHint(provider),
    };
  }
  return null;
}

function classifyPrismaRuntimeError(
  error: unknown,
  name: string,
  code: string | undefined,
  message: string,
  provider: DbProvider,
  dbLabel: string,
): DbErrorInfo | null {
  if (message.includes("prepared statement") || message.includes("42P05")) {
    return {
      status: 503,
      code: "DATABASE_POOLER_ERROR",
      provider,
      dbCode: code ?? "42P05",
      message: `Lỗi pooler/prepared statement trên ${dbLabel}.`,
      hint: "Nếu dùng Supabase Transaction Pooler (port 6543), thêm ?pgbouncer=true vào DATABASE_URL.",
    };
  }
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    name === "PrismaClientInitializationError"
  ) {
    return {
      status: 503,
      code: "DATABASE_UNAVAILABLE",
      provider,
      dbCode: code,
      message: `Không thể khởi tạo kết nối ${dbLabel}${code ? ` (${code})` : ""}.`,
      hint: getConnectionHint(provider),
    };
  }
  if (
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    name === "PrismaClientUnknownRequestError"
  ) {
    return {
      status: 503,
      code: "DATABASE_UNKNOWN_ERROR",
      provider,
      dbCode: code,
      message: `Lỗi truy vấn không xác định trên ${dbLabel}.`,
      hint: getConnectionHint(provider),
    };
  }
  if (
    error instanceof Prisma.PrismaClientRustPanicError ||
    name === "PrismaClientRustPanicError"
  ) {
    return {
      status: 500,
      code: "DATABASE_ENGINE_ERROR",
      provider,
      message: `Lỗi nội bộ Prisma engine khi dùng ${dbLabel}.`,
    };
  }
  return null;
}

/**
 * Classifies Prisma / DB errors across BOTH @prisma/client (PostgreSQL)
 * and node_modules/.prisma/mysql-client (MySQL) without relying solely on instanceof.
 */
export function classifyDatabaseError(error: unknown): DbErrorInfo | null {
  const provider = getDbProviderSafe();
  const dbLabel = getDbDisplayName(provider);
  const envName = getDbEnvVarName(provider);
  const { name, code, message } = getErrorMeta(error);

  if (isDatabaseConfigFailure(error, name, message)) {
    return {
      status: 500,
      code: "DATABASE_CONFIG_ERROR",
      provider: error instanceof DatabaseConfigError ? error.provider : provider,
      message,
    };
  }

  const isKnown =
    error instanceof Prisma.PrismaClientKnownRequestError ||
    (name === "PrismaClientKnownRequestError" && Boolean(code));
  if (isKnown && code) {
    const known = classifyKnownPrismaCode(code, provider, dbLabel, envName);
    if (known) return known;
  }

  return classifyPrismaRuntimeError(error, name, code, message, provider, dbLabel);
}

function buildDbErrorResponse(dbError: DbErrorInfo, error: unknown) {
  const isDev = process.env.NODE_ENV !== "production";
  const requestId = dbError.status >= 500 ? crypto.randomUUID() : undefined;
  if (dbError.status >= 500) {
    console.error(
      `[DB_ERROR:${dbError.provider}] requestId=${requestId} code=${dbError.code} dbCode=${dbError.dbCode ?? "none"} message=${dbError.message}`,
      dbError.hint ? `hint=${dbError.hint}` : "",
      error,
    );
  }
  return NextResponse.json(
    {
      success: false,
      error: {
        code: dbError.code,
        message: dbError.message,
        provider: dbError.provider,
        ...(requestId ? { requestId } : {}),
        ...(dbError.dbCode ? { dbCode: dbError.dbCode } : {}),
        ...(isDev && dbError.hint ? { hint: dbError.hint } : {}),
      },
    },
    { status: dbError.status },
  );
}

function buildValidationErrorResponse(error: ZodError) {
  const messages = error.errors
    .map((e) => `${e.path.join(".")}: ${e.message}`)
    .join("; ");
  return NextResponse.json(
    {
      success: false,
      error: { code: "VALIDATION_ERROR", message: messages },
    },
    { status: 400 },
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return buildValidationErrorResponse(error);
  }

  const dbError = classifyDatabaseError(error);
  if (dbError) {
    return buildDbErrorResponse(dbError, error);
  }

  const requestId = crypto.randomUUID();
  console.error(`[API_ERROR] requestId=${requestId}`, error);
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Đã xảy ra lỗi hệ thống.",
        requestId,
      },
    },
    { status: 500 },
  );
}
