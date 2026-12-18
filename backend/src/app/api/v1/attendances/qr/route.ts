import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { createAttendanceQr } from "@/modules/attendance/attendance.service";
import { createAttendanceQrSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = createAttendanceQrSchema.parse(body);
    const data = await createAttendanceQr(user, parsed);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
