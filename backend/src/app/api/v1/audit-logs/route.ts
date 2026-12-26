import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listAuditLogs } from "@/modules/audit-logs/audit-logs.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const limitParam = sp.get("limit");
    const limit = limitParam ? Math.min(Math.max(Math.trunc(Number(limitParam)) || 50, 1), 200) : 50;
    const pageParam = sp.get("page");
    const page = pageParam ? Math.max(Math.trunc(Number(pageParam)) || 1, 1) : 1;
    const date = sp.get("date") ?? undefined;
    const from = sp.get("from") ?? undefined;
    const to = sp.get("to") ?? undefined;
    const action = sp.get("action") ?? undefined;

    const data = await listAuditLogs({ limit, page, date, from, to, action });
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
