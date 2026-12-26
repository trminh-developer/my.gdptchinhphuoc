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

const BRANCH_SCOPED_ROLES = new Set<UserRole>([
  UserRole.DOAN_TRUONG,
  UserRole.DOAN_PHO,
  UserRole.PHU_TRACH_DOI,
]);

function extractRequestToken(req: NextRequest): string {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const token = bearer ?? req.cookies.get("gdpt_token")?.value ?? null;
  if (!token) {
    throw new ApiError(401, "Vui lòng đăng nhập để tiếp tục.", "UNAUTHORIZED");
  }
  return token;
}

async function verifyTokenSubject(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.sub === "string" && payload.sub.length > 0) {
      return payload.sub;
    }
  } catch {
    throw new ApiError(
      401,
      "Phiên đăng nhập đã hết hạn hoặc không hợp lệ.",
      "UNAUTHORIZED",
    );
  }
  throw new ApiError(401, "Token không hợp lệ.", "UNAUTHORIZED");
}

async function loadActiveAuthUser(userId: string): Promise<AuthUser> {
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
}

export async function getAuthUser(req: NextRequest): Promise<AuthUser> {
  const token = extractRequestToken(req);
  const userId = await verifyTokenSubject(token);
  return loadActiveAuthUser(userId);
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

function assertSameBranch(user: AuthUser, targetBranchId: string | null | undefined) {
  if (!user.branchId || user.branchId !== targetBranchId) {
    throw new ApiError(
      403,
      "Bạn chỉ được thao tác trong phạm vi ngành được phân công (BR16).",
      "FORBIDDEN",
    );
  }
}

export function assertBranchAccess(
  user: AuthUser,
  targetBranchId: string | null | undefined,
) {
  if (isUnitLevel(user)) return;
  if (BRANCH_SCOPED_ROLES.has(user.role)) {
    assertSameBranch(user, targetBranchId);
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
    if (targetBranchId) {
      assertSameBranch(user, targetBranchId);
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
