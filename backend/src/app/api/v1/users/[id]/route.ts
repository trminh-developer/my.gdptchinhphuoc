import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthUser, requireRoles } from "@/common/guards/auth-guard";
import { updateUser, deleteUser } from "@/modules/users/users.service";
import { updateUserSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    requireRoles(user, [UserRole.ADMIN]);
    const { id } = await params;
    const body = await req.json();
    const parsed = updateUserSchema.parse(body);
    const updated = await updateUser(id, parsed, user);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    requireRoles(user, [UserRole.ADMIN]);
    const { id } = await params;
    const result = await deleteUser(id, user);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
