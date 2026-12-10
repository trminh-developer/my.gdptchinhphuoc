import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { getReportsSummary } from "@/modules/reports/reports.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    await getAuthUser(req);
    const data = await getReportsSummary();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
