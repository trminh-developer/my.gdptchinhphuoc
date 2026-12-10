import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { prisma } from "@/lib/prisma";
import { JWT_SECRET, JWT_EXPIRES_IN } from "@/config/constants";
import { ApiError } from "@/common/filters/api-error";
import { recordAuditLog } from "@/common/decorators/audit";

export async function login(username: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      branch: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, code: true, name: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new ApiError(
      401,
      "Tên đăng nhập hoặc mật khẩu không đúng.",
      "INVALID_CREDENTIALS",
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(
      401,
      "Tên đăng nhập hoặc mật khẩu không đúng.",
      "INVALID_CREDENTIALS",
    );
  }

  const token = await new SignJWT({
    sub: user.id,
    username: user.username,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(JWT_SECRET);

  await recordAuditLog({
    userId: user.id,
    action: "LOGIN",
    entityType: "User",
    entityId: user.id,
    details: { username: user.username, role: user.role },
  });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      branchId: user.branchId,
      teamId: user.teamId,
      personId: user.personId,
      branch: user.branch,
      team: user.team,
    },
  };
}
