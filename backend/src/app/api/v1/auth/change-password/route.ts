import { NextRequest } from "next/server";
import { getAuthUser } from "@/common/guards/auth-guard";
import { ok, handleApiError } from "@/common/filters/api-error";
import { changePassword } from "@/modules/auth/auth.service";
import { changePasswordSchema } from "@/common/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();
    const parsed = changePasswordSchema.parse(body);
    const result = await changePassword(
      user.id,
      parsed.currentPassword,
      parsed.newPassword,
    );
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
