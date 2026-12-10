import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { ok, handleApiError } from "@/common/filters/api-error";
import { getProfile, updateProfile } from "@/modules/auth/auth.service";
import { updateProfileSchema } from "@/common/validators/schemas";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const profile = await getProfile(user.id);
    return ok(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = updateProfileSchema.parse(body);
    const updated = await updateProfile(user.id, parsed);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
