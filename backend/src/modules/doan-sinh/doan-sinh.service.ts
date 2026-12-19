import bcrypt from "bcryptjs";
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
  generateUniqueUsername,
  resolveUpdatedUsername,
} from "@/common/utils/username";
import {
  AuthUser,
  assertBranchAccess,
  assertTeamAccess,
  isUnitLevel,
} from "@/common/guards/auth-guard";
import {
  normalizePersonData,
  PersonInput,
} from "@/modules/persons/persons.service";
import { recordAuditLog } from "@/common/decorators/audit";

export async function listDoanSinhs(
  filters: {
    search?: string;
    branchId?: string;
    teamId?: string;
    status?: DoanSinhStatus;
  },
  actor: AuthUser,
) {
  const where: Prisma.DoanSinhWhereInput = {};

  if (!isUnitLevel(actor)) {
    if (
      actor.role === UserRole.DOAN_TRUONG ||
      actor.role === UserRole.DOAN_PHO
    ) {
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

  return prisma.doanSinh.findMany({
    where,
    include: {
      person: {
        include: {
          positionAssignments: {
            where: { status: AssignmentStatus.ACTIVE },
            include: {
              position: true,
            },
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

  const existing = await prisma.doanSinh.findUnique({
    where: { code: data.code.trim() },
  });
  if (existing) {
    throw new ApiError(
      409,
      `Mã Đoàn sinh "${data.code}" đã tồn tại.`,
      "DUPLICATE_CODE",
    );
  }

  if (data.currentTeamId) {
    const team = await prisma.team.findUnique({
      where: { id: data.currentTeamId },
    });
    if (!team || team.branchId !== data.currentBranchId) {
      throw new ApiError(
        400,
        "Đội được chọn không thuộc ngành đã chọn (BR07).",
        "INVALID_TEAM_BRANCH",
      );
    }
  }

  const joinDate = data.joinDate ? new Date(data.joinDate) : new Date();
  const autoUsername = await generateUniqueUsername(data.fullName, data.code);

  const defaultPasswordHash = await bcrypt.hash("123456", 10);

  const created = await prisma.$transaction(async (tx) => {
    const person = await tx.person.create({
      data: normalizePersonData(data),
    });

    const ds = await tx.doanSinh.create({
      data: {
        code: data.code.trim(),
        personId: person.id,
        currentBranchId: data.currentBranchId,
        currentTeamId: data.currentTeamId || null,
        joinDate,
        status: data.status ?? DoanSinhStatus.ACTIVE,
        notes: data.notes || null,
      },
      include: {
        person: true,
        currentBranch: true,
        currentTeam: true,
      },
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
        passwordHash: defaultPasswordHash,
        fullName: person.fullName,
        role: UserRole.DOAN_SINH,
        branchId: data.currentBranchId,
        teamId: data.currentTeamId || null,
        personId: person.id,
        isActive: (data.status ?? DoanSinhStatus.ACTIVE) === DoanSinhStatus.ACTIVE,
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
      defaultPassword: "123456",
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

  const isStatusChanging = data.status && data.status !== existing.status;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.person.update({
      where: { id: existing.personId },
      data: {
        fullName: data.fullName?.trim(),
        phapDanh:
          data.phapDanh !== undefined
            ? data.phapDanh?.trim() || null
            : undefined,
        dateOfBirth:
          data.dateOfBirth !== undefined
            ? data.dateOfBirth
              ? new Date(data.dateOfBirth)
              : null
            : undefined,
        gender: data.gender,
        phone:
          data.phone !== undefined ? data.phone?.trim() || null : undefined,
        email:
          data.email !== undefined ? data.email?.trim() || null : undefined,
        address:
          data.address !== undefined ? data.address?.trim() || null : undefined,
      },
    });

    const ds = await tx.doanSinh.update({
      where: { id },
      data: {
        status: data.status,
        notes: data.notes !== undefined ? data.notes || null : undefined,
      },
      include: {
        person: true,
        currentBranch: true,
        currentTeam: true,
      },
    });

    // Section 5.8: If status changes to LEFT/TRANSFERRED, end active position assignments and current membership
    if (
      isStatusChanging &&
      (data.status === DoanSinhStatus.LEFT ||
        data.status === DoanSinhStatus.TRANSFERRED)
    ) {
      const now = new Date();
      await tx.positionAssignment.updateMany({
        where: {
          personId: existing.personId,
          status: AssignmentStatus.ACTIVE,
        },
        data: {
          status: AssignmentStatus.ENDED,
          endDate: now,
          note:
            data.statusChangeReason ||
            `Kết thúc do thay đổi trạng thái: ${data.status}`,
        },
      });

      await tx.membershipHistory.updateMany({
        where: { doanSinhId: id, isCurrent: true },
        data: { isCurrent: false, endDate: now },
      });
    }

    // Sync linked User account (fullName, username & isActive)
    const linkedUser = await tx.user.findUnique({
      where: { personId: existing.personId },
      select: { id: true, role: true, username: true, fullName: true },
    });
    if (linkedUser) {
      const trimmedName = data.fullName?.trim();
      const nextUsername = await resolveUpdatedUsername({
        currentUsername: linkedUser.username,
        currentFullName: linkedUser.fullName,
        nextFullName: trimmedName,
        fallbackCode: existing.code,
        userId: linkedUser.id,
        db: tx,
      });

      await tx.user.update({
        where: { id: linkedUser.id },
        data: {
          ...(trimmedName ? { fullName: trimmedName } : {}),
          ...(nextUsername ? { username: nextUsername } : {}),
          ...(isStatusChanging
            ? { isActive: data.status === DoanSinhStatus.ACTIVE }
            : {}),
        },
      });
    }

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

  await prisma.$transaction(async (tx) => {
    const attendanceIds = existing.attendances.map((a) => a.id);
    if (attendanceIds.length > 0) {
      await tx.attendanceHistory.deleteMany({
        where: { attendanceId: { in: attendanceIds } },
      });
      await tx.attendance.deleteMany({ where: { doanSinhId: id } });
    }

    await tx.membershipHistory.deleteMany({ where: { doanSinhId: id } });
    await tx.doanSinh.delete({ where: { id } });

    if (!existing.person.huynhTruong) {
      await tx.positionAssignment.deleteMany({
        where: { personId: existing.personId },
      });
      await tx.activity.updateMany({
        where: { picPersonId: existing.personId },
        data: { picPersonId: null },
      });
      if (existing.person.user) {
        await tx.auditLog.updateMany({
          where: { userId: existing.person.user.id },
          data: { userId: null },
        });
        await tx.user.delete({ where: { id: existing.person.user.id } });
      }
      await tx.person.delete({ where: { id: existing.personId } });
    }
  });

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_DOAN_SINH",
    entityType: "DoanSinh",
    entityId: id,
    details: { code: existing.code },
  });

  return { deleted: true };
}
