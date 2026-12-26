import { prisma } from "@/lib/prisma";
import { AssignmentStatus, DoanSinhStatus, UserRole } from "@prisma/client";
import { ApiError } from "@/common/filters/api-error";
import { AuthUser, requireRoles } from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

const BRANCH_MANAGER_ROLES: UserRole[] = [
  UserRole.ADMIN,
  UserRole.GIA_TRUONG,
  UserRole.BAN_THUONG_VU,
];

async function assertUniqueBranchCode(code: string) {
  const existing = await prisma.branch.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, `Mã ngành "${code}" đã tồn tại.`, "DUPLICATE_CODE");
  }
}

async function loadDeletableBranchOrThrow(id: string) {
  const existing = await prisma.branch.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          teams: true,
          currentDoanSinhs: true,
          huynhTruongs: true,
          membershipHistories: true,
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy ngành.", "NOT_FOUND");
  }

  if (
    existing._count.teams > 0 ||
    existing._count.currentDoanSinhs > 0 ||
    existing._count.huynhTruongs > 0 ||
    existing._count.membershipHistories > 0
  ) {
    throw new ApiError(
      409,
      "Không thể xóa ngành đang có đội, Đoàn sinh, Huynh trưởng hoặc lịch sử sinh hoạt trực thuộc.",
      "HAS_RELATIONS",
    );
  }

  return existing;
}

export async function listBranches() {
  return prisma.branch.findMany({
    orderBy: { displayOrder: "asc" },
    include: {
      teams: {
        orderBy: { displayOrder: "asc" },
        include: {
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
      },
      positionAssignments: {
        where: { status: AssignmentStatus.ACTIVE, teamId: null },
        include: {
          position: true,
          person: { select: { id: true, fullName: true, phapDanh: true } },
        },
      },
      _count: {
        select: {
          currentDoanSinhs: { where: { status: DoanSinhStatus.ACTIVE } },
          huynhTruongs: true,
        },
      },
    },
  });
}

export async function getBranchById(id: string) {
  const branch = await prisma.branch.findUnique({
    where: { id },
    include: {
      teams: { orderBy: { displayOrder: "asc" } },
      positionAssignments: {
        where: { status: AssignmentStatus.ACTIVE },
        include: {
          position: true,
          person: true,
          team: true,
        },
      },
    },
  });
  if (!branch) {
    throw new ApiError(404, "Không tìm thấy ngành.", "NOT_FOUND");
  }
  return branch;
}

export async function createBranch(
  data: {
    code: string;
    name: string;
    genderGroup?: string | null;
    teamLeaderTitle: string;
    teamDeputyTitle: string;
    displayOrder?: number;
  },
  actor: AuthUser,
) {
  requireRoles(actor, BRANCH_MANAGER_ROLES);

  const code = data.code.trim().toUpperCase();
  await assertUniqueBranchCode(code);

  const org = await prisma.organization.findFirst();
  if (!org) {
    throw new ApiError(400, "Chưa khởi tạo thông tin đơn vị.", "ORG_NOT_FOUND");
  }

  const created = await prisma.branch.create({
    data: {
      organizationId: org.id,
      code,
      name: data.name.trim(),
      genderGroup: data.genderGroup || null,
      teamLeaderTitle: data.teamLeaderTitle.trim(),
      teamDeputyTitle: data.teamDeputyTitle.trim(),
      displayOrder: data.displayOrder ?? 0,
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_BRANCH",
    entityType: "Branch",
    entityId: created.id,
    details: { code: created.code, name: created.name },
  });

  return created;
}

export async function updateBranch(
  id: string,
  data: {
    code?: string;
    name?: string;
    genderGroup?: string | null;
    teamLeaderTitle?: string;
    teamDeputyTitle?: string;
    displayOrder?: number;
  },
  actor: AuthUser,
) {
  requireRoles(actor, BRANCH_MANAGER_ROLES);

  const existing = await prisma.branch.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy ngành.", "NOT_FOUND");
  }

  const newCode = data.code?.trim().toUpperCase();
  if (newCode && newCode !== existing.code) {
    await assertUniqueBranchCode(newCode);
  }

  const updated = await prisma.branch.update({
    where: { id },
    data: {
      ...(newCode ? { code: newCode } : {}),
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.genderGroup !== undefined ? { genderGroup: data.genderGroup || null } : {}),
      ...(data.teamLeaderTitle !== undefined ? { teamLeaderTitle: data.teamLeaderTitle.trim() } : {}),
      ...(data.teamDeputyTitle !== undefined ? { teamDeputyTitle: data.teamDeputyTitle.trim() } : {}),
      ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_BRANCH",
    entityType: "Branch",
    entityId: updated.id,
    details: { code: updated.code, name: updated.name },
  });

  return updated;
}

export async function deleteBranch(id: string, actor: AuthUser) {
  requireRoles(actor, BRANCH_MANAGER_ROLES);

  const existing = await loadDeletableBranchOrThrow(id);

  await prisma.$transaction(async (tx) => {
    await tx.position.updateMany({ where: { branchId: id }, data: { branchId: null } });
    await tx.positionAssignment.deleteMany({ where: { branchId: id } });
    await tx.activity.updateMany({ where: { branchId: id }, data: { branchId: null } });
    await tx.user.updateMany({ where: { branchId: id }, data: { branchId: null } });
    await tx.branch.delete({ where: { id } });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_BRANCH",
    entityType: "Branch",
    entityId: id,
    details: { code: existing.code, name: existing.name },
  });

  return { deleted: true };
}
