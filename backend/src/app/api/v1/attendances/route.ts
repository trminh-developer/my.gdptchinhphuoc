import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { getAttendanceByActivity, batchMarkAttendance } from "@/modules/attendance/attendance.service";
import { batchAttendanceSchema } from "@/common/validators/schemas";
import { ApiError, ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const activityId = sp.get("activityId");
    if (!activityId) {
      throw new ApiError(400, "Thiếu tham số activityId.", "BAD_REQUEST");
    }
    const branchId = sp.get("branchId") ?? undefined;
    const data = await getAttendanceByActivity(user, activityId, branchId);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = batchAttendanceSchema.parse(body);
    const data = await batchMarkAttendance(user, parsed);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
