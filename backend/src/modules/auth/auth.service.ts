import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { prisma, getDbProviderSafe } from "@/lib/prisma";
import { JWT_SECRET, JWT_EXPIRES_IN } from "@/config/constants";
import { ApiError } from "@/common/filters/api-error";
import { recordAuditLog } from "@/common/decorators/audit";
import { resolveUpdatedUsername } from "@/common/utils/username";

export async function signAuthToken(user: {
  id: string;
  username: string;
  role: string;
}) {
  return new SignJWT({
    sub: user.id,
    username: user.username,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(JWT_SECRET);
}

const loginUserInclude = {
  branch: { select: { id: true, code: true, name: true } },
  team: { select: { id: true, code: true, name: true } },
} as const;

async function findUserByIdentifier(identifier: string) {
  const byUsername = await prisma.user.findUnique({
    where: { username: identifier },
    include: loginUserInclude,
  });
  if (byUsername) {
    return { user: byUsername, loginBy: "username" as const };
  }

  if (!identifier.includes("@")) {
    return { user: null, loginBy: "username" as const };
  }

  const emailFilter =
    getDbProviderSafe() === "mysql"
      ? { equals: identifier }
      : { equals: identifier, mode: "insensitive" as const };

  const matches = await prisma.user.findMany({
    where: { person: { email: emailFilter } },
    include: loginUserInclude,
    take: 2,
  });

  if (matches.length > 1) {
    throw new ApiError(
      409,
      "Email này đang được gắn với nhiều tài khoản. Vui lòng đăng nhập bằng tên đăng nhập.",
      "AMBIGUOUS_EMAIL",
    );
  }

  return { user: matches[0] ?? null, loginBy: "email" as const };
}

export async function login(identifier: string, password: string) {
  const normalized = identifier.trim();
  const { user, loginBy } = await findUserByIdentifier(normalized);

  if (!user || !user.isActive) {
    throw new ApiError(
      401,
      "Tên đăng nhập, email hoặc mật khẩu không đúng.",
      "INVALID_CREDENTIALS",
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(
      401,
      "Tên đăng nhập, email hoặc mật khẩu không đúng.",
      "INVALID_CREDENTIALS",
    );
  }

  const token = await signAuthToken({
    id: user.id,
    username: user.username,
    role: user.role,
  });

  await recordAuditLog({
    userId: user.id,
    action: "LOGIN",
    entityType: "User",
    entityId: user.id,
    details: { username: user.username, role: user.role, loginBy },
  });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      branchId: user.branchId,
      teamId: user.teamId,
      personId: user.personId,
      branch: user.branch,
      team: user.team,
    },
  };
}

export async function refreshSession(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      branch: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, code: true, name: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new ApiError(
      401,
      "Tài khoản không tồn tại hoặc đã bị khóa.",
      "UNAUTHORIZED",
    );
  }

  const token = await signAuthToken({
    id: user.id,
    username: user.username,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      branchId: user.branchId,
      teamId: user.teamId,
      personId: user.personId,
      branch: user.branch,
      team: user.team,
    },
  };
}

const profileSelect = {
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
  updatedAt: true,
  branch: { select: { id: true, code: true, name: true } },
  team: { select: { id: true, code: true, name: true } },
  person: {
    select: {
      id: true,
      fullName: true,
      phapDanh: true,
      dateOfBirth: true,
      gender: true,
      phone: true,
      email: true,
      address: true,
      huynhTruong: {
        select: { id: true, code: true, status: true, joinDate: true },
      },
      doanSinh: {
        select: { id: true, code: true, status: true, joinDate: true },
      },
      positionAssignments: {
        where: { status: "ACTIVE" as const },
        select: {
          id: true,
          scopeType: true,
          startDate: true,
          position: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, name: true } },
          team: { select: { id: true, name: true } },
        },
        orderBy: { startDate: "desc" as const },
      },
    },
  },
};

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: profileSelect,
  });

  if (!user || !user.isActive) {
    throw new ApiError(404, "Không tìm thấy hồ sơ người dùng.", "NOT_FOUND");
  }

  return user;
}

export async function updateProfile(
  userId: string,
  data: {
    fullName?: string;
    avatarUrl?: string | null;
    phapDanh?: string | null;
    dateOfBirth?: string | null;
    gender?: "MALE" | "FEMALE" | "OTHER";
    phone?: string | null;
    email?: string | null;
    address?: string | null;
  },
) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, personId: true, isActive: true, username: true, fullName: true },
  });

  if (!existing || !existing.isActive) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  const trimmedName = data.fullName?.trim();
  const hasAvatarUpdate = data.avatarUrl !== undefined;

  await prisma.$transaction(async (tx) => {
    if (trimmedName || hasAvatarUpdate) {
      const nextUsername = trimmedName
        ? await resolveUpdatedUsername({
            currentUsername: existing.username,
            currentFullName: existing.fullName,
            nextFullName: trimmedName,
            userId,
            db: tx,
          })
        : null;

      await tx.user.update({
        where: { id: userId },
        data: {
          ...(trimmedName ? { fullName: trimmedName } : {}),
          ...(nextUsername ? { username: nextUsername } : {}),
          ...(hasAvatarUpdate ? { avatarUrl: data.avatarUrl || null } : {}),
        },
      });
    }

    if (existing.personId) {
      const personData: Record<string, unknown> = {};
      if (trimmedName) personData.fullName = trimmedName;
      if (data.phapDanh !== undefined) personData.phapDanh = data.phapDanh || null;
      if (data.dateOfBirth !== undefined) {
        personData.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
      }
      if (data.gender !== undefined) personData.gender = data.gender;
      if (data.phone !== undefined) personData.phone = data.phone || null;
      if (data.email !== undefined) personData.email = data.email || null;
      if (data.address !== undefined) personData.address = data.address || null;

      if (Object.keys(personData).length > 0) {
        await tx.person.update({
          where: { id: existing.personId },
          data: personData,
        });
      }
    }
  });

  await recordAuditLog({
    userId,
    action: "UPDATE_PROFILE",
    entityType: "User",
    entityId: userId,
    details: { fullName: trimmedName },
  });

  return getProfile(userId);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new ApiError(404, "Không tìm thấy tài khoản.", "NOT_FOUND");
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new ApiError(
      400,
      "Mật khẩu hiện tại không chính xác.",
      "INVALID_PASSWORD",
    );
  }

  const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash);
  if (isSamePassword) {
    throw new ApiError(
      400,
      "Mật khẩu mới phải khác mật khẩu hiện tại.",
      "SAME_PASSWORD",
    );
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });

  await recordAuditLog({
    userId,
    action: "CHANGE_PASSWORD",
    entityType: "User",
    entityId: userId,
    details: { selfService: true },
  });

  return { changed: true, message: "Đổi mật khẩu thành công." };
}
