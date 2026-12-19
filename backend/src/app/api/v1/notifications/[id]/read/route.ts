import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { markNotificationRead } from "@/modules/notifications/notifications.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getAuthUser(req);
    const { id } = await context.params;
    const updated = await markNotificationRead(user.id, id);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
