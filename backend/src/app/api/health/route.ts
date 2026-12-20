import { NextResponse } from "next/server";
import { prisma, getDbProviderSafe } from "@/lib/prisma";
import { classifyDatabaseError } from "@/common/filters/api-error";
import { getSafeEnvFlags } from "@/config/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = getDbProviderSafe();
  const env = getSafeEnvFlags();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      success: true,
      data: {
        status: "ok",
        database: "connected",
        provider,
        env,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    const dbError = classifyDatabaseError(error);
    console.error(
      `[HEALTH_CHECK_ERROR:${provider}]`,
      dbError?.code ?? "UNKNOWN",
      dbError?.dbCode ?? "",
      error,
    );
    const isDev = process.env.NODE_ENV !== "production";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: dbError?.code ?? "SERVICE_UNAVAILABLE",
          provider,
          ...(dbError?.dbCode ? { dbCode: dbError.dbCode } : {}),
          message: dbError?.message ?? `Database connection failed (${provider})`,
          ...(isDev && dbError?.hint ? { hint: dbError.hint } : {}),
        },
        env,
      },
      { status: dbError?.status ?? 503 },
    );
  }
}
