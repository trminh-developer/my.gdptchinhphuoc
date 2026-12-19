import { prisma } from "@/lib/prisma";
import { AssignmentStatus, DoanSinhStatus, UserRole } from "@prisma/client";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
  requireRoles,
} from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

export async function listTeams(branchId?: string) {
  return prisma.team.findMany({
    where: branchId ? { branchId } : undefined,
    orderBy: [{ branch: { displayOrder: "asc" } }, { displayOrder: "asc" }],
    include: {
      branch: {
        select: {
          id: true,
          code: true,
          name: true,
          teamLeaderTitle: true,
          teamDeputyTitle: true,
        },
      },
      _count: {
        select: {
          currentDoanSinhs: { where: { status: DoanSinhStatus.ACTIVE } },
        },
      },
      positionAssignments: {
        where: { status: AssignmentStatus.ACTIVE },
        include: {
          position: true,
          person: { select: { id: true, fullName: true, phapDanh: true } },
        },
      },
    },
  });
}

export async function getTeamById(id: string) {
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      branch: true,
      currentDoanSinhs: {
        include: {
          person: true,
        },
      },
      positionAssignments: {
        where: { status: AssignmentStatus.ACTIVE },
        include: {
          position: true,
          person: true,
        },
      },
    },
  });
  if (!team) {
    throw new ApiError(404, "Không tìm thấy đội.", "NOT_FOUND");
  }
  return team;
}

export async function createTeam(
  data: {
    branchId: string;
    code: string;
    name: string;
    displayOrder?: number;
  },
  actor: AuthUser,
) {
  requireRoles(actor, [
    UserRole.ADMIN,
    UserRole.GIA_TRUONG,
    UserRole.BAN_THUONG_VU,
    UserRole.DOAN_TRUONG,
    UserRole.DOAN_PHO,
  ]);
  assertBranchAccess(actor, data.branchId);

  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
  if (!branch) {
    throw new ApiError(404, "Không tìm thấy ngành.", "NOT_FOUND");
  }

  const code = data.code.trim().toUpperCase();
  const existing = await prisma.team.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, `Mã đội "${code}" đã tồn tại.`, "DUPLICATE_CODE");
  }

  const created = await prisma.team.create({
    data: {
      branchId: data.branchId,
      code,
      name: data.name.trim(),
      displayOrder: data.displayOrder ?? 0,
    },
    include: {
      branch: {
        select: {
          id: true,
          code: true,
          name: true,
          teamLeaderTitle: true,
          teamDeputyTitle: true,
        },
      },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_TEAM",
    entityType: "Team",
    entityId: created.id,
    details: { code: created.code, name: created.name, branchId: created.branchId },
  });

  return created;
}

export async function updateTeam(
  id: string,
  data: {
    branchId?: string;
    code?: string;
    name?: string;
    displayOrder?: number;
  },
  actor: AuthUser,
) {
  requireRoles(actor, [
    UserRole.ADMIN,
    UserRole.GIA_TRUONG,
    UserRole.BAN_THUONG_VU,
    UserRole.DOAN_TRUONG,
    UserRole.DOAN_PHO,
  ]);

  const existing = await prisma.team.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy đội.", "NOT_FOUND");
  }
  assertBranchAccess(actor, existing.branchId);

  if (data.branchId && data.branchId !== existing.branchId) {
    assertBranchAccess(actor, data.branchId);
    const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
    if (!branch) {
      throw new ApiError(404, "Không tìm thấy ngành mới.", "NOT_FOUND");
    }
  }

  const newCode = data.code?.trim().toUpperCase();
  if (newCode && newCode !== existing.code) {
    const dup = await prisma.team.findUnique({ where: { code: newCode } });
    if (dup) {
      throw new ApiError(409, `Mã đội "${newCode}" đã tồn tại.`, "DUPLICATE_CODE");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const team = await tx.team.update({
      where: { id },
      data: {
        ...(data.branchId ? { branchId: data.branchId } : {}),
        ...(newCode ? { code: newCode } : {}),
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
      },
      include: {
        branch: {
          select: {
            id: true,
            code: true,
            name: true,
            teamLeaderTitle: true,
            teamDeputyTitle: true,
          },
        },
      },
    });

    if (data.branchId && data.branchId !== existing.branchId) {
      await tx.doanSinh.updateMany({
        where: { currentTeamId: id },
        data: { currentBranchId: data.branchId },
      });
      await tx.user.updateMany({
        where: { teamId: id },
        data: { branchId: data.branchId },
      });
    }

    return team;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_TEAM",
    entityType: "Team",
    entityId: updated.id,
    details: { code: updated.code, name: updated.name, branchId: updated.branchId },
  });

  return updated;
}

export async function deleteTeam(id: string, actor: AuthUser) {
  requireRoles(actor, [
    UserRole.ADMIN,
    UserRole.GIA_TRUONG,
    UserRole.BAN_THUONG_VU,
    UserRole.DOAN_TRUONG,
    UserRole.DOAN_PHO,
  ]);

  const existing = await prisma.team.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy đội.", "NOT_FOUND");
  }
  assertBranchAccess(actor, existing.branchId);

  await prisma.$transaction(async (tx) => {
    await tx.doanSinh.updateMany({
      where: { currentTeamId: id },
      data: { currentTeamId: null },
    });
    await tx.user.updateMany({
      where: { teamId: id },
      data: { teamId: null },
    });
    await tx.positionAssignment.deleteMany({ where: { teamId: id } });
    await tx.membershipHistory.updateMany({
      where: { teamId: id },
      data: { teamId: null },
    });
    await tx.activity.updateMany({
      where: { teamId: id },
      data: { teamId: null },
    });
    await tx.team.delete({ where: { id } });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_TEAM",
    entityType: "Team",
    entityId: id,
    details: { code: existing.code, name: existing.name },
  });

  return { deleted: true };
}
