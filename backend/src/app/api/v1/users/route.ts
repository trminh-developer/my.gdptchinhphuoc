import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { getAuthUser, requireRoles } from "@/common/guards/auth-guard";
import { listUsers, createUser } from "@/modules/users/users.service";
import { createUserSchema } from "@/common/validators/schemas";
import { ok, handleApiError } from "@/common/filters/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    requireRoles(user, [UserRole.ADMIN, UserRole.GIA_TRUONG, UserRole.BAN_THUONG_VU]);
    const data = await listUsers();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    requireRoles(user, [UserRole.ADMIN]);
    const body = await req.json();
    const parsed = createUserSchema.parse(body);
    const created = await createUser(parsed, user);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
