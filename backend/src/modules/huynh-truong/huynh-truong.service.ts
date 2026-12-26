import {
  AssignmentStatus,
  HuynhTruongStatus,
  Prisma,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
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

function buildHuynhTruongListWhere(
  filters: { search?: string; branchId?: string; status?: HuynhTruongStatus },
  actor: AuthUser,
): Prisma.HuynhTruongWhereInput {
  const where: Prisma.HuynhTruongWhereInput = {};

  if (!isUnitLevel(actor)) {
    if (actor.role === UserRole.DOAN_TRUONG || actor.role === UserRole.DOAN_PHO) {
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

  return where;
}

async function assertUniqueHuynhTruongCode(code: string) {
  const existing = await prisma.huynhTruong.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(
      409,
      `Mã Huynh trưởng "${code}" đã tồn tại.`,
      "DUPLICATE_CODE",
    );
  }
}

export async function listHuynhTruongs(
  filters: { search?: string; branchId?: string; status?: HuynhTruongStatus },
  actor: AuthUser,
) {
  return prisma.huynhTruong.findMany({
    where: buildHuynhTruongListWhere(filters, actor),
    include: {
      person: {
        include: {
          user: { select: { avatarUrl: true } },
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
          user: { select: { avatarUrl: true } },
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

  const code = data.code.trim();
  await assertUniqueHuynhTruongCode(code);

  const { username: autoUsername, passwordHash } =
    await prepareMemberAccountCredentials(data.fullName, data.code);
  const status = data.status ?? HuynhTruongStatus.ACTIVE;

  const created = await prisma.$transaction(async (tx) => {
    const person = await tx.person.create({ data: normalizePersonData(data) });

    const ht = await tx.huynhTruong.create({
      data: {
        code,
        personId: person.id,
        branchId: data.branchId || null,
        status,
        joinDate: data.joinDate ? new Date(data.joinDate) : null,
        notes: data.notes || null,
      },
      include: { person: true, branch: true },
    });

    await tx.user.create({
      data: {
        username: autoUsername,
        passwordHash,
        fullName: person.fullName,
        role: UserRole.DOAN_PHO,
        branchId: data.branchId || null,
        personId: person.id,
        isActive: status === HuynhTruongStatus.ACTIVE,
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
      defaultPassword: DEFAULT_MEMBER_PASSWORD,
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

  const isStatusChanging = Boolean(data.status && data.status !== existing.status);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.person.update({
      where: { id: existing.personId },
      data: buildPersonUpdateData(data),
    });

    const ht = await tx.huynhTruong.update({
      where: { id },
      data: {
        code: data.code?.trim(),
        branchId: data.branchId !== undefined ? data.branchId || null : undefined,
        status: data.status,
        joinDate:
          data.joinDate !== undefined
            ? data.joinDate
              ? new Date(data.joinDate)
              : null
            : undefined,
        notes: data.notes !== undefined ? data.notes || null : undefined,
      },
      include: { person: true, branch: true },
    });

    if (isStatusChanging && data.status === HuynhTruongStatus.INACTIVE) {
      await endActiveMemberPositions(
        tx,
        existing.personId,
        "Kết thúc do Huynh trưởng ngừng công tác",
      );
    }

    await syncLinkedMemberUser(tx, {
      personId: existing.personId,
      fallbackCode: existing.code,
      nextFullName: data.fullName,
      branchId: data.branchId !== undefined ? data.branchId || null : undefined,
      isActive: isStatusChanging ? data.status === HuynhTruongStatus.ACTIVE : undefined,
      preserveAdminActive: true,
    });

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

function assertNotAdminAccount(role?: UserRole) {
  if (role === UserRole.ADMIN) {
    throw new ApiError(
      403,
      "Không thể xóa hồ sơ gắn với tài khoản Quản trị viên.",
      "FORBIDDEN",
    );
  }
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

  assertNotAdminAccount(existing.person.user?.role);

  await prisma.$transaction(async (tx) => {
    await tx.huynhTruong.delete({ where: { id } });

    if (!existing.person.doanSinh) {
      await cleanupOrphanedPerson(tx, existing.personId, existing.person.user?.id);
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
