import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { updateActivity, deleteActivity } from "@/modules/activities/activities.service";
import { updateActivitySchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const body = await req.json();
    const parsed = updateActivitySchema.parse(body);
    const updated = await updateActivity(user, id, parsed);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    const { id } = await params;
    const result = await deleteActivity(user, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
