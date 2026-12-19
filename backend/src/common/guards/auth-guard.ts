import { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { UserRole } from "@prisma/client";
import { JWT_SECRET } from "@/config/constants";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  branchId: string | null;
  teamId: string | null;
  personId: string | null;
}

export async function getAuthUser(req: NextRequest): Promise<AuthUser> {
  const authHeader = req.headers.get("authorization");
  let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    token = req.cookies.get("gdpt_token")?.value ?? null;
  }

  if (!token) {
    throw new ApiError(401, "Vui lòng đăng nhập để tiếp tục.", "UNAUTHORIZED");
  }

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.sub;
    if (!userId) {
      throw new ApiError(401, "Token không hợp lệ.", "UNAUTHORIZED");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        branchId: true,
        teamId: true,
        personId: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new ApiError(
        401,
        "Tài khoản không tồn tại hoặc đã bị khóa.",
        "UNAUTHORIZED",
      );
    }

    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      branchId: user.branchId,
      teamId: user.teamId,
      personId: user.personId,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      401,
      "Phiên đăng nhập đã hết hạn hoặc không hợp lệ.",
      "UNAUTHORIZED",
    );
  }
}

export function requireRoles(user: AuthUser, allowedRoles: UserRole[]) {
  if (!allowedRoles.includes(user.role)) {
    throw new ApiError(
      403,
      "Bạn không có quyền thực hiện thao tác này (BR16).",
      "FORBIDDEN",
    );
  }
}

export function isUnitLevel(user: AuthUser) {
  return (
    user.role === UserRole.ADMIN ||
    user.role === UserRole.GIA_TRUONG ||
    user.role === UserRole.BAN_THUONG_VU
  );
}

export function assertBranchAccess(
  user: AuthUser,
  targetBranchId: string | null | undefined,
) {
  if (isUnitLevel(user)) return;
  if (
    user.role === UserRole.DOAN_TRUONG ||
    user.role === UserRole.DOAN_PHO ||
    user.role === UserRole.PHU_TRACH_DOI
  ) {
    if (!user.branchId || user.branchId !== targetBranchId) {
      throw new ApiError(
        403,
        "Bạn chỉ được thao tác trong phạm vi ngành được phân công (BR16).",
        "FORBIDDEN",
      );
    }
    return;
  }
  throw new ApiError(
    403,
    "Bạn không có quyền truy cập phạm vi ngành này.",
    "FORBIDDEN",
  );
}

export function assertTeamAccess(
  user: AuthUser,
  targetTeamId: string | null | undefined,
  targetBranchId?: string | null,
) {
  if (isUnitLevel(user)) return;
  if (user.role === UserRole.DOAN_TRUONG || user.role === UserRole.DOAN_PHO) {
    if (targetBranchId && user.branchId !== targetBranchId) {
      throw new ApiError(
        403,
        "Bạn chỉ được thao tác trong phạm vi ngành được phân công (BR16).",
        "FORBIDDEN",
      );
    }
    return;
  }
  if (user.role === UserRole.PHU_TRACH_DOI) {
    if (!user.teamId || user.teamId !== targetTeamId) {
      throw new ApiError(
        403,
        "Bạn chỉ được thao tác trong phạm vi đội được phân công (BR16).",
        "FORBIDDEN",
      );
    }
    return;
  }
  throw new ApiError(
    403,
    "Bạn không có quyền truy cập phạm vi đội này.",
    "FORBIDDEN",
  );
}
