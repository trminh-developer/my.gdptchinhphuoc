import bcrypt from "bcryptjs";
import { NotificationType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import { AuthUser } from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";
import { resolveUpdatedUsername } from "@/common/utils/username";

export async function listUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      role: true,
      branchId: true,
      teamId: true,
      personId: true,
      isActive: true,
      createdAt: true,
      branch: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createUser(
  data: {
    username: string;
    password: string;
    fullName: string;
    role: UserRole;
    branchId?: string | null;
    teamId?: string | null;
    personId?: string | null;
    isActive?: boolean;
  },
  actor: AuthUser,
) {
  const existing = await prisma.user.findUnique({
    where: { username: data.username },
  });
  if (existing) {
    throw new ApiError(409, "Tên đăng nhập đã tồn tại.", "DUPLICATE_USERNAME");
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const created = await prisma.user.create({
    data: {
      username: data.username,
      passwordHash,
      fullName: data.fullName,
      role: data.role,
      branchId: data.branchId ?? null,
      teamId: data.teamId ?? null,
      personId: data.personId ?? null,
      isActive: data.isActive ?? true,
    },
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      role: true,
      branchId: true,
      teamId: true,
      isActive: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_USER",
    entityType: "User",
    entityId: created.id,
    details: { username: created.username, role: created.role },
  });

  return created;
}

export async function updateUser(
  id: string,
  data: {
    fullName?: string;
    password?: string;
    role?: UserRole;
    branchId?: string | null;
    teamId?: string | null;
    isActive?: boolean;
  },
  actor: AuthUser,
) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  if (existing.id === actor.id) {
    if (data.isActive === false) {
      throw new ApiError(403, "Không thể tự khóa tài khoản Quản trị viên đang đăng nhập.", "FORBIDDEN");
    }
    if (data.role && data.role !== UserRole.ADMIN) {
      throw new ApiError(403, "Không thể tự hạ quyền tài khoản Quản trị viên đang đăng nhập.", "FORBIDDEN");
    }
  }

  if (existing.role === UserRole.ADMIN && existing.id !== actor.id) {
    throw new ApiError(403, "Không thể khóa hoặc chỉnh sửa tài khoản Quản trị viên khác.", "FORBIDDEN");
  }

  const trimmedName = data.fullName?.trim();
  const nextUsername = await resolveUpdatedUsername({
    currentUsername: existing.username,
    currentFullName: existing.fullName,
    nextFullName: trimmedName,
    userId: id,
  });

  const updateData: Record<string, unknown> = {
    fullName: trimmedName ?? data.fullName,
    ...(nextUsername ? { username: nextUsername } : {}),
    role: data.role,
    branchId: data.branchId,
    teamId: data.teamId,
    isActive: data.isActive,
  };

  if (data.password) {
    updateData.passwordHash = await bcrypt.hash(data.password, 10);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      role: true,
      branchId: true,
      teamId: true,
      isActive: true,
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_USER",
    entityType: "User",
    entityId: updated.id,
    details: { role: updated.role, isActive: updated.isActive },
  });

  return updated;
}

export async function deleteUser(id: string, actor: AuthUser) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  if (existing.id === actor.id) {
    throw new ApiError(403, "Không thể tự xóa tài khoản Quản trị viên đang đăng nhập.", "FORBIDDEN");
  }

  if (existing.role === UserRole.ADMIN) {
    throw new ApiError(403, "Không thể xóa tài khoản Quản trị viên.", "FORBIDDEN");
  }

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.updateMany({
      where: { userId: id },
      data: { userId: null },
    });
    await tx.user.delete({ where: { id } });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_USER",
    entityType: "User",
    entityId: id,
    details: { username: existing.username, role: existing.role },
  });

  return { deleted: true };
}

export async function resetUserPassword(id: string, actor: AuthUser) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  if (existing.id === actor.id || existing.role === UserRole.ADMIN) {
    throw new ApiError(
      403,
      "Không thể đặt lại mật khẩu mặc định cho tài khoản Quản trị viên.",
      "FORBIDDEN",
    );
  }

  const passwordHash = await bcrypt.hash("123456", 10);
  await prisma.user.update({
    where: { id },
    data: { passwordHash },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "RESET_PASSWORD",
    entityType: "User",
    entityId: id,
    details: { username: existing.username },
  });

  return { reset: true, message: "Đã đặt lại mật khẩu về mặc định 123456." };
}

export async function removeUserAvatar(
  id: string,
  reason: string,
  actor: AuthUser,
) {
  const existing = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      fullName: true,
      role: true,
      avatarUrl: true,
    },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  if (existing.role === UserRole.ADMIN && existing.id !== actor.id) {
    throw new ApiError(
      403,
      "Không thể xóa ảnh đại diện của Quản trị viên khác.",
      "FORBIDDEN",
    );
  }

  if (!existing.avatarUrl) {
    throw new ApiError(400, "Tài khoản này chưa có ảnh đại diện.", "NO_AVATAR");
  }

  const trimmedReason = reason.trim();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { avatarUrl: null },
    });

    await tx.notification.create({
      data: {
        userId: id,
        type: NotificationType.SYSTEM,
        title: "Ảnh đại diện đã bị xóa",
        message: `Ảnh đại diện của bạn đã bị quản trị viên xóa. Lý do: ${trimmedReason}`,
        link: "/profile",
      },
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "REMOVE_USER_AVATAR",
    entityType: "User",
    entityId: id,
    details: { username: existing.username, reason: trimmedReason },
  });

  return {
    id: existing.id,
    username: existing.username,
    fullName: existing.fullName,
    avatarUrl: null,
  };
}
