import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { markAllNotificationsRead } from "@/modules/notifications/notifications.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const result = await markAllNotificationsRead(user.id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
