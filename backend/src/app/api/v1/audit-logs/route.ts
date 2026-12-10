import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listAuditLogs } from "@/modules/audit-logs/audit-logs.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const limitParam = req.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(Number(limitParam) || 50, 1), 200) : 50;
    const data = await listAuditLogs(limit);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
