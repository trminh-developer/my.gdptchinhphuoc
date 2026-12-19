import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { listNotifications } from "@/modules/notifications/notifications.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const sp = req.nextUrl.searchParams;
    const limitParam = sp.get("limit");
    const limit = limitParam ? Number(limitParam) : undefined;
    const unreadOnly = sp.get("unreadOnly") === "true";

    const data = await listNotifications(user.id, {
      limit: Number.isFinite(limit) ? limit : undefined,
      unreadOnly,
    });
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
