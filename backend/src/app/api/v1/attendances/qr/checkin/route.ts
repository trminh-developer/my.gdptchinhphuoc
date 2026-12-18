import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { checkInWithQr } from "@/modules/attendance/attendance.service";
import { qrCheckInSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = qrCheckInSchema.parse(body);
    const data = await checkInWithQr(user, parsed.token);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
