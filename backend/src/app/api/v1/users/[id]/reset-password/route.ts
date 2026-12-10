import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthUser, requireRoles } from "@/common/guards/auth-guard";
import { resetUserPassword } from "@/modules/users/users.service";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    requireRoles(user, [UserRole.ADMIN]);
    const { id } = await params;
    const result = await resetUserPassword(id, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
