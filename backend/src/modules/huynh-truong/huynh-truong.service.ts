import bcrypt from "bcryptjs";
import {
  AssignmentStatus,
  HuynhTruongStatus,
  Prisma,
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
  isUnitLevel,
} from "@/common/guards/auth-guard";
import {
  normalizePersonData,
  PersonInput,
} from "@/modules/persons/persons.service";
import { recordAuditLog } from "@/common/decorators/audit";

export async function listHuynhTruongs(
  filters: { search?: string; branchId?: string; status?: HuynhTruongStatus },
  actor: AuthUser,
) {
  const where: Prisma.HuynhTruongWhereInput = {};

  if (!isUnitLevel(actor)) {
    if (
      actor.role === UserRole.DOAN_TRUONG ||
      actor.role === UserRole.DOAN_PHO
    ) {
      where.branchId = actor.branchId ?? "__NONE__";
    } else {
      throw new ApiError(
        403,
        "Bạn không có quyền xem danh sách Huynh trưởng (BR16).",
        "FORBIDDEN",
      );
    }
  } else if (filters.branchId) {
    where.branchId = filters.branchId;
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

  return prisma.huynhTruong.findMany({
    where,
    include: {
      person: {
        include: {
          positionAssignments: {
            where: { status: AssignmentStatus.ACTIVE },
            include: {
              position: true,
              branch: { select: { id: true, name: true } },
            },
          },
        },
      },
      branch: { select: { id: true, code: true, name: true } },
    },
    orderBy: { code: "asc" },
  });
}

export async function getHuynhTruongById(id: string, actor: AuthUser) {
  const ht = await prisma.huynhTruong.findUnique({
    where: { id },
    include: {
      branch: true,
      person: {
        include: {
          positionAssignments: {
            include: {
              position: true,
              organization: { select: { id: true, name: true } },
              branch: { select: { id: true, name: true } },
              team: { select: { id: true, name: true } },
            },
            orderBy: { startDate: "desc" },
          },
        },
      },
    },
  });

  if (!ht) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Huynh trưởng.", "NOT_FOUND");
  }

  if (!isUnitLevel(actor) && ht.branchId) {
    assertBranchAccess(actor, ht.branchId);
  }

  return ht;
}

export async function createHuynhTruong(
  data: PersonInput & {
    code: string;
    branchId?: string | null;
    status?: HuynhTruongStatus;
    joinDate?: string | null;
    notes?: string | null;
  },
  actor: AuthUser,
) {
  if (!isUnitLevel(actor)) {
    assertBranchAccess(actor, data.branchId);
  }

  const existing = await prisma.huynhTruong.findUnique({
    where: { code: data.code.trim() },
  });
  if (existing) {
    throw new ApiError(
      409,
      `Mã Huynh trưởng "${data.code}" đã tồn tại.`,
      "DUPLICATE_CODE",
    );
  }

  const autoUsername = await generateUniqueUsername(data.fullName, data.code);

  const defaultPasswordHash = await bcrypt.hash("123456", 10);

  const created = await prisma.$transaction(async (tx) => {
    const person = await tx.person.create({
      data: normalizePersonData(data),
    });

    const ht = await tx.huynhTruong.create({
      data: {
        code: data.code.trim(),
        personId: person.id,
        branchId: data.branchId || null,
        status: data.status ?? HuynhTruongStatus.ACTIVE,
        joinDate: data.joinDate ? new Date(data.joinDate) : null,
        notes: data.notes || null,
      },
      include: {
        person: true,
        branch: true,
      },
    });

    await tx.user.create({
      data: {
        username: autoUsername,
        passwordHash: defaultPasswordHash,
        fullName: person.fullName,
        role: UserRole.DOAN_PHO,
        branchId: data.branchId || null,
        personId: person.id,
        isActive: (data.status ?? HuynhTruongStatus.ACTIVE) === HuynhTruongStatus.ACTIVE,
      },
    });

    return ht;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_HUYNH_TRUONG",
    entityType: "HuynhTruong",
    entityId: created.id,
    details: { code: created.code, fullName: created.person.fullName, autoUsername },
  });

  return {
    ...created,
    provisionedAccount: {
      username: autoUsername,
      defaultPassword: "123456",
      role: UserRole.DOAN_PHO,
    },
  };
}

export async function updateHuynhTruong(
  id: string,
  data: Partial<PersonInput> & {
    code?: string;
    branchId?: string | null;
    status?: HuynhTruongStatus;
    joinDate?: string | null;
    notes?: string | null;
  },
  actor: AuthUser,
) {
  const existing = await prisma.huynhTruong.findUnique({
    where: { id },
    include: { person: true },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Huynh trưởng.", "NOT_FOUND");
  }

  if (!isUnitLevel(actor)) {
    assertBranchAccess(actor, existing.branchId);
  }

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

    const ht = await tx.huynhTruong.update({
      where: { id },
      data: {
        code: data.code?.trim(),
        branchId:
          data.branchId !== undefined ? data.branchId || null : undefined,
        status: data.status,
        joinDate:
          data.joinDate !== undefined
            ? data.joinDate
              ? new Date(data.joinDate)
              : null
            : undefined,
        notes: data.notes !== undefined ? data.notes || null : undefined,
      },
      include: {
        person: true,
        branch: true,
      },
    });

    const isStatusChanging = data.status && data.status !== existing.status;
    if (isStatusChanging && data.status === HuynhTruongStatus.INACTIVE) {
      await tx.positionAssignment.updateMany({
        where: {
          personId: existing.personId,
          status: AssignmentStatus.ACTIVE,
        },
        data: {
          status: AssignmentStatus.ENDED,
          endDate: new Date(),
          note: "Kết thúc do Huynh trưởng ngừng công tác",
        },
      });
    }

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
          ...(data.branchId !== undefined ? { branchId: data.branchId || null } : {}),
          ...(isStatusChanging && linkedUser.role !== UserRole.ADMIN
            ? { isActive: data.status === HuynhTruongStatus.ACTIVE }
            : {}),
        },
      });
    }

    return ht;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_HUYNH_TRUONG",
    entityType: "HuynhTruong",
    entityId: updated.id,
    details: { code: updated.code, status: updated.status },
  });

  return updated;
}

export async function deleteHuynhTruong(id: string, actor: AuthUser) {
  const existing = await prisma.huynhTruong.findUnique({
    where: { id },
    include: {
      person: {
        include: {
          doanSinh: { select: { id: true } },
          user: { select: { id: true, role: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hồ sơ Huynh trưởng.", "NOT_FOUND");
  }

  if (!isUnitLevel(actor)) {
    assertBranchAccess(actor, existing.branchId);
  }

  if (existing.person.user?.role === UserRole.ADMIN) {
    throw new ApiError(
      403,
      "Không thể xóa hồ sơ gắn với tài khoản Quản trị viên.",
      "FORBIDDEN",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.huynhTruong.delete({ where: { id } });

    if (!existing.person.doanSinh) {
      await tx.activity.updateMany({
        where: { picPersonId: existing.personId },
        data: { picPersonId: null },
      });
      await tx.positionAssignment.deleteMany({
        where: { personId: existing.personId },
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
    action: "DELETE_HUYNH_TRUONG",
    entityType: "HuynhTruong",
    entityId: id,
    details: { code: existing.code },
  });

  return { deleted: true };
}
