import {
  AssignmentStatus,
  DoanSinhStatus,
  Prisma,
  TransferType,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
  assertTeamAccess,
  isUnitLevel,
} from "@/common/guards/auth-guard";
import {
  buildPersonUpdateData,
  cleanupOrphanedPerson,
  DEFAULT_MEMBER_PASSWORD,
  endActiveMemberPositions,
  normalizePersonData,
  PersonInput,
  prepareMemberAccountCredentials,
  syncLinkedMemberUser,
} from "@/modules/persons/persons.service";
import { recordAuditLog } from "@/common/decorators/audit";

function buildDoanSinhListWhere(
  filters: {
    search?: string;
    branchId?: string;
    teamId?: string;
    status?: DoanSinhStatus;
  },
  actor: AuthUser,
): Prisma.DoanSinhWhereInput {
  const where: Prisma.DoanSinhWhereInput = {};

  if (!isUnitLevel(actor)) {
    if (actor.role === UserRole.DOAN_TRUONG || actor.role === UserRole.DOAN_PHO) {
      where.currentBranchId = actor.branchId ?? "__NONE__";
      if (filters.teamId) where.currentTeamId = filters.teamId;
    } else if (actor.role === UserRole.PHU_TRACH_DOI) {
      where.currentTeamId = actor.teamId ?? "__NONE__";
    } else if (actor.role === UserRole.DOAN_SINH) {
      where.personId = actor.personId ?? "__NONE__";
    }
  } else {
    if (filters.branchId) where.currentBranchId = filters.branchId;
    if (filters.teamId) where.currentTeamId = filters.teamId;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.search) {
    where.OR = [
      { code: { contains: filters.search } },
      { person: { fullName: { contains: filters.search } } },
      { person: { phapDanh: { contains: filters.search } } },
    ];
  }

  return where;
}

async function assertUniqueDoanSinhCode(code: string) {
  const existing = await prisma.doanSinh.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(
      409,
      `Mã Đoàn sinh "${code}" đã tồn tại.`,
      "DUPLICATE_CODE",
    );
  }
}

async function assertTeamBelongsToBranch(teamId: string, branchId: string) {
  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team || team.branchId !== branchId) {
    throw new ApiError(
      400,
      "Đội được chọn không thuộc ngành đã chọn (BR07).",
      "INVALID_TEAM_BRANCH",
    );
  }
}

export async function listDoanSinhs(
  filters: {
    search?: string;
    branchId?: string;
    teamId?: string;
    status?: DoanSinhStatus;
  },
  actor: AuthUser,
) {
  return prisma.doanSinh.findMany({
    where: buildDoanSinhListWhere(filters, actor),
    include: {
      person: {
        include: {
          user: { select: { avatarUrl: true } },
          positionAssignments: {
            where: { status: AssignmentStatus.ACTIVE },
            include: { position: true },
          },
        },
      },
      currentBranch: { select: { id: true, code: true, name: true } },
      currentTeam: { select: { id: true, code: true, name: true } },
    },
    orderBy: { code: "asc" },
  });
}

export async function getDoanSinhById(id: string, actor: AuthUser) {
  const ds = await prisma.doanSinh.findUnique({
    where: { id },
    include: {
      currentBranch: true,
      currentTeam: true,
      person: {
        include: {
          user: { select: { avatarUrl: true } },
          positionAssignments: {
            include: {
              position: true,
              branch: { select: { id: true, name: true } },
              team: { select: { id: true, name: true } },
            },
            orderBy: { startDate: "desc" },
          },
        },
      },
      membershipHistories: {
        include: {
          branch: { select: { id: true, name: true } },
          team: { select: { id: true, name: true } },
        },
        orderBy: { startDate: "desc" },
      },
      attendances: {
        include: {
          activity: {
            select: {
              id: true,
              code: true,
              title: true,
              startTime: true,
              scopeType: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!ds) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Đoàn sinh.", "NOT_FOUND");
  }

  if (actor.role === UserRole.DOAN_SINH) {
    if (ds.personId !== actor.personId) {
      throw new ApiError(
        403,
        "Bạn chỉ được xem thông tin cá nhân của mình (BR16).",
        "FORBIDDEN",
      );
    }
  } else {
    assertTeamAccess(actor, ds.currentTeamId, ds.currentBranchId);
  }

  return ds;
}

export async function createDoanSinh(
  data: PersonInput & {
    code: string;
    currentBranchId: string;
    currentTeamId?: string | null;
    joinDate?: string | null;
    status?: DoanSinhStatus;
    notes?: string | null;
  },
  actor: AuthUser,
) {
  assertBranchAccess(actor, data.currentBranchId);

  const code = data.code.trim();
  await assertUniqueDoanSinhCode(code);

  if (data.currentTeamId) {
    await assertTeamBelongsToBranch(data.currentTeamId, data.currentBranchId);
  }

  const joinDate = data.joinDate ? new Date(data.joinDate) : new Date();
  const { username: autoUsername, passwordHash } =
    await prepareMemberAccountCredentials(data.fullName, data.code);
  const status = data.status ?? DoanSinhStatus.ACTIVE;

  const created = await prisma.$transaction(async (tx) => {
    const person = await tx.person.create({ data: normalizePersonData(data) });

    const ds = await tx.doanSinh.create({
      data: {
        code,
        personId: person.id,
        currentBranchId: data.currentBranchId,
        currentTeamId: data.currentTeamId || null,
        joinDate,
        status,
        notes: data.notes || null,
      },
      include: { person: true, currentBranch: true, currentTeam: true },
    });

    await tx.membershipHistory.create({
      data: {
        doanSinhId: ds.id,
        branchId: data.currentBranchId,
        teamId: data.currentTeamId || null,
        startDate: joinDate,
        transferType: TransferType.INITIAL,
        reason: "Tiếp nhận Đoàn sinh mới",
        isCurrent: true,
        createdById: actor.id,
      },
    });

    await tx.user.create({
      data: {
        username: autoUsername,
        passwordHash,
        fullName: person.fullName,
        role: UserRole.DOAN_SINH,
        branchId: data.currentBranchId,
        teamId: data.currentTeamId || null,
        personId: person.id,
        isActive: status === DoanSinhStatus.ACTIVE,
      },
    });

    return ds;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_DOAN_SINH",
    entityType: "DoanSinh",
    entityId: created.id,
    details: {
      code: created.code,
      fullName: created.person.fullName,
      branchId: created.currentBranchId,
      autoUsername,
    },
  });

  return {
    ...created,
    provisionedAccount: {
      username: autoUsername,
      defaultPassword: DEFAULT_MEMBER_PASSWORD,
      role: UserRole.DOAN_SINH,
    },
  };
}

export async function updateDoanSinh(
  id: string,
  data: Partial<PersonInput> & {
    status?: DoanSinhStatus;
    notes?: string | null;
    statusChangeReason?: string;
  },
  actor: AuthUser,
) {
  const existing = await prisma.doanSinh.findUnique({
    where: { id },
    include: { person: true },
  });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Đoàn sinh.", "NOT_FOUND");
  }

  assertTeamAccess(actor, existing.currentTeamId, existing.currentBranchId);

  const isStatusChanging = Boolean(data.status && data.status !== existing.status);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.person.update({
      where: { id: existing.personId },
      data: buildPersonUpdateData(data),
    });

    const ds = await tx.doanSinh.update({
      where: { id },
      data: {
        status: data.status,
        notes: data.notes !== undefined ? data.notes || null : undefined,
      },
      include: { person: true, currentBranch: true, currentTeam: true },
    });

    if (
      isStatusChanging &&
      (data.status === DoanSinhStatus.LEFT ||
        data.status === DoanSinhStatus.TRANSFERRED)
    ) {
      const now = new Date();
      await endActiveMemberPositions(
        tx,
        existing.personId,
        data.statusChangeReason || `Kết thúc do thay đổi trạng thái: ${data.status}`,
        now,
      );
      await tx.membershipHistory.updateMany({
        where: { doanSinhId: id, isCurrent: true },
        data: { isCurrent: false, endDate: now },
      });
    }

    await syncLinkedMemberUser(tx, {
      personId: existing.personId,
      fallbackCode: existing.code,
      nextFullName: data.fullName,
      isActive: isStatusChanging ? data.status === DoanSinhStatus.ACTIVE : undefined,
    });

    return ds;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_DOAN_SINH",
    entityType: "DoanSinh",
    entityId: updated.id,
    details: { code: updated.code, status: updated.status },
  });

  return updated;
}

async function deleteDoanSinhDependencies(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  id: string,
  attendanceIds: string[],
  personId: string,
  hasHuynhTruong: boolean,
  linkedUserId?: string,
) {
  if (attendanceIds.length > 0) {
    await tx.attendanceHistory.deleteMany({
      where: { attendanceId: { in: attendanceIds } },
    });
    await tx.attendance.deleteMany({ where: { doanSinhId: id } });
  }

  await tx.membershipHistory.deleteMany({ where: { doanSinhId: id } });
  await tx.doanSinh.delete({ where: { id } });

  if (!hasHuynhTruong) {
    await cleanupOrphanedPerson(tx, personId, linkedUserId);
  }
}

export async function deleteDoanSinh(id: string, actor: AuthUser) {
  const existing = await prisma.doanSinh.findUnique({
    where: { id },
    include: {
      attendances: { select: { id: true } },
      person: {
        include: {
          huynhTruong: { select: { id: true } },
          user: { select: { id: true, role: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Đoàn sinh.", "NOT_FOUND");
  }

  assertTeamAccess(actor, existing.currentTeamId, existing.currentBranchId);

  if (existing.person.user?.role === UserRole.ADMIN) {
    throw new ApiError(
      403,
      "Không thể xóa hồ sơ gắn với tài khoản Quản trị viên.",
      "FORBIDDEN",
    );
  }

  await prisma.$transaction((tx) =>
    deleteDoanSinhDependencies(
      tx,
      id,
      existing.attendances.map((a) => a.id),
      existing.personId,
      Boolean(existing.person.huynhTruong),
      existing.person.user?.id,
    ),
  );

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_DOAN_SINH",
    entityType: "DoanSinh",
    entityId: id,
    details: { code: existing.code },
  });

  return { deleted: true };
}
