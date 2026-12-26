import { AssignmentStatus, PositionScope, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
  isUnitLevel,
} from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

const ASSIGNMENT_INCLUDE = {
  person: { select: { id: true, fullName: true, phapDanh: true } },
  position: true,
  branch: { select: { id: true, name: true } },
  team: { select: { id: true, name: true } },
} as const;

async function resolveAssignmentScope(
  data: {
    scopeType: PositionScope;
    organizationId?: string | null;
    branchId?: string | null;
    teamId?: string | null;
  },
  positionBranchId: string | null,
  actor: AuthUser,
) {
  let organizationId = data.organizationId ?? null;
  const branchId = data.branchId ?? null;
  const teamId = data.teamId ?? null;

  if (data.scopeType === PositionScope.UNIT) {
    if (!isUnitLevel(actor)) {
      throw new ApiError(
        403,
        "Chỉ Ban Thường vụ hoặc Quản trị viên mới được bổ nhiệm chức vụ cấp đơn vị.",
        "FORBIDDEN",
      );
    }
    if (!organizationId) {
      const org = await prisma.organization.findFirst();
      organizationId = org?.id ?? null;
    }
    return { organizationId, branchId, teamId };
  }

  if (data.scopeType === PositionScope.BRANCH) {
    if (!branchId) {
      throw new ApiError(
        400,
        "Vui lòng chọn ngành cho chức vụ cấp ngành.",
        "BRANCH_REQUIRED",
      );
    }
    assertBranchAccess(actor, branchId);
    return { organizationId, branchId, teamId };
  }

  if (!branchId || !teamId) {
    throw new ApiError(
      400,
      "Vui lòng chọn ngành và đội cho chức vụ phụ trách đội.",
      "TEAM_REQUIRED",
    );
  }
  assertBranchAccess(actor, branchId);

  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team || team.branchId !== branchId) {
    throw new ApiError(400, "Đội không thuộc ngành đã chọn.", "INVALID_TEAM_BRANCH");
  }
  // BR05: Chức danh phụ trách đội phải phù hợp với ngành
  if (positionBranchId && positionBranchId !== branchId) {
    throw new ApiError(
      400,
      "Chức danh phụ trách đội không phù hợp với ngành đã chọn (BR05).",
      "INVALID_BRANCH_POSITION",
    );
  }

  return { organizationId, branchId, teamId };
}

async function validateAssigneeEligibility(
  personId: string,
  targetType: string,
  scopeType: PositionScope,
  teamId: string | null,
) {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    include: { huynhTruong: true, doanSinh: true },
  });
  if (!person) {
    throw new ApiError(404, "Không tìm thấy nhân sự.", "NOT_FOUND");
  }
  if (targetType === "HUYNH_TRUONG" && !person.huynhTruong) {
    throw new ApiError(
      400,
      "Chức vụ này chỉ dành cho Huynh trưởng (BR09).",
      "INVALID_PERSON_TYPE",
    );
  }
  if (targetType === "DOAN_SINH" && !person.doanSinh) {
    throw new ApiError(
      400,
      "Chức vụ phụ trách đội này dành cho Đoàn sinh (BR09).",
      "INVALID_PERSON_TYPE",
    );
  }
  if (
    scopeType === PositionScope.TEAM &&
    person.doanSinh &&
    person.doanSinh.currentTeamId !== teamId
  ) {
    throw new ApiError(
      400,
      "Đoàn sinh được bổ nhiệm phải đang sinh hoạt tại đội này (BR09).",
      "PERSON_NOT_IN_TEAM",
    );
  }
}

async function handleExclusivePositionConflicts(params: {
  positionId: string;
  positionName: string;
  scopeType: PositionScope;
  organizationId: string | null;
  branchId: string | null;
  teamId: string | null;
  startDate: Date;
  endDate: Date | null;
  replaceExisting?: boolean;
}) {
  const existingAssignments = await prisma.positionAssignment.findMany({
    where: {
      positionId: params.positionId,
      organizationId:
        params.scopeType === PositionScope.UNIT ? params.organizationId : undefined,
      branchId: params.scopeType !== PositionScope.UNIT ? params.branchId : undefined,
      teamId: params.scopeType === PositionScope.TEAM ? params.teamId : undefined,
      OR: [
        { status: AssignmentStatus.ACTIVE },
        {
          status: AssignmentStatus.ENDED,
          AND: [
            { startDate: { lt: params.endDate ?? new Date("2999-12-31") } },
            { OR: [{ endDate: null }, { endDate: { gt: params.startDate } }] },
          ],
        },
      ],
    },
    include: { person: { select: { fullName: true } } },
  });

  const activeConflicts = existingAssignments.filter(
    (a) => a.status === AssignmentStatus.ACTIVE,
  );
  if (activeConflicts.length > 0) {
    if (!params.replaceExisting) {
      throw new ApiError(
        409,
        `Vị trí "${params.positionName}" hiện đang do "${activeConflicts[0].person.fullName}" đảm nhiệm (BR03/BR08/BR11). Vui lòng miễn nhiệm người cũ trước khi bổ nhiệm mới.`,
        "POSITION_OCCUPIED",
      );
    }
    for (const conflict of activeConflicts) {
      await prisma.positionAssignment.update({
        where: { id: conflict.id },
        data: {
          status: AssignmentStatus.ENDED,
          endDate: params.startDate,
          note: "Miễn nhiệm do bổ nhiệm nhân sự mới thay thế",
        },
      });
      await syncUserRoleFromAssignments(conflict.personId);
    }
  }

  const endedConflicts = existingAssignments.filter(
    (a) => a.status === AssignmentStatus.ENDED,
  );
  if (endedConflicts.length > 0) {
    throw new ApiError(
      409,
      `Khoảng thời gian bổ nhiệm bị chồng lấn với một lần bổ nhiệm trước đó cho vị trí "${params.positionName}" (BR11).`,
      "OVERLAPPING_ASSIGNMENT",
    );
  }
}

async function syncAssignedUserRole(
  personId: string,
  scopeType: PositionScope,
  positionCode: string,
  branchId: string | null,
  teamId: string | null,
) {
  const linkedUser = await prisma.user.findUnique({
    where: { personId },
    select: { id: true, role: true },
  });
  if (!linkedUser || linkedUser.role === UserRole.ADMIN) return;

  let syncedRole: UserRole = linkedUser.role;
  if (scopeType === PositionScope.UNIT) {
    syncedRole =
      positionCode === "GIA_TRUONG" ? UserRole.GIA_TRUONG : UserRole.BAN_THUONG_VU;
  } else if (scopeType === PositionScope.BRANCH) {
    syncedRole =
      positionCode === "DOAN_TRUONG" ? UserRole.DOAN_TRUONG : UserRole.DOAN_PHO;
  } else if (scopeType === PositionScope.TEAM) {
    syncedRole = UserRole.PHU_TRACH_DOI;
  }

  await prisma.user.update({
    where: { id: linkedUser.id },
    data: { role: syncedRole, branchId, teamId },
  });
}

async function syncUserRoleFromAssignments(personId: string) {
  const linkedUser = await prisma.user.findUnique({
    where: { personId },
    select: { id: true, role: true },
  });
  if (!linkedUser || linkedUser.role === UserRole.ADMIN) return;

  const remaining = await prisma.positionAssignment.findMany({
    where: { personId, status: AssignmentStatus.ACTIVE },
    include: { position: true },
    orderBy: { startDate: "desc" },
  });

  let nextRole: UserRole | null = null;
  let nextBranchId: string | null = null;
  let nextTeamId: string | null = null;

  const unitAsg = remaining.find((a) => a.scopeType === PositionScope.UNIT);
  const gtAsg = remaining.find(
    (a) => a.scopeType === PositionScope.UNIT && a.position.code === "GIA_TRUONG",
  );
  const dtAsg = remaining.find(
    (a) => a.scopeType === PositionScope.BRANCH && a.position.code === "DOAN_TRUONG",
  );
  const branchAsg = remaining.find((a) => a.scopeType === PositionScope.BRANCH);
  const teamAsg = remaining.find((a) => a.scopeType === PositionScope.TEAM);

  if (gtAsg) {
    nextRole = UserRole.GIA_TRUONG;
  } else if (unitAsg) {
    nextRole = UserRole.BAN_THUONG_VU;
  } else if (dtAsg) {
    nextRole = UserRole.DOAN_TRUONG;
    nextBranchId = dtAsg.branchId;
  } else if (branchAsg) {
    nextRole = UserRole.DOAN_PHO;
    nextBranchId = branchAsg.branchId;
  } else if (teamAsg) {
    nextRole = UserRole.PHU_TRACH_DOI;
    nextBranchId = teamAsg.branchId;
    nextTeamId = teamAsg.teamId;
  } else {
    const person = await prisma.person.findUnique({
      where: { id: personId },
      include: { huynhTruong: true, doanSinh: true },
    });
    if (person?.huynhTruong) {
      nextRole = UserRole.DOAN_PHO;
      nextBranchId = person.huynhTruong.branchId;
    } else if (person?.doanSinh) {
      nextRole = UserRole.DOAN_SINH;
      nextBranchId = person.doanSinh.currentBranchId;
      nextTeamId = person.doanSinh.currentTeamId;
    }
  }

  if (nextRole) {
    await prisma.user.update({
      where: { id: linkedUser.id },
      data: { role: nextRole, branchId: nextBranchId, teamId: nextTeamId },
    });
  }
}

export async function listPositions(scopeType?: PositionScope, branchId?: string) {
  return prisma.position.findMany({
    where: {
      ...(scopeType ? { scopeType } : {}),
      ...(branchId ? { OR: [{ branchId }, { branchId: null }] } : {}),
    },
    include: { branch: { select: { id: true, name: true } } },
    orderBy: [{ scopeType: "asc" }, { isPrimary: "desc" }, { name: "asc" }],
  });
}

export async function listPositionAssignments(filters: {
  status?: AssignmentStatus;
  branchId?: string;
  teamId?: string;
  personId?: string;
}) {
  return prisma.positionAssignment.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      ...(filters.teamId ? { teamId: filters.teamId } : {}),
      ...(filters.personId ? { personId: filters.personId } : {}),
    },
    include: {
      person: {
        select: {
          id: true,
          fullName: true,
          phapDanh: true,
          huynhTruong: { select: { id: true, code: true } },
          doanSinh: { select: { id: true, code: true } },
        },
      },
      position: true,
      organization: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
  });
}

export async function assignPosition(
  data: {
    personId: string;
    positionId: string;
    scopeType: PositionScope;
    organizationId?: string | null;
    branchId?: string | null;
    teamId?: string | null;
    startDate: string;
    endDate?: string | null;
    note?: string | null;
    replaceExisting?: boolean;
  },
  actor: AuthUser,
) {
  if (
    !isUnitLevel(actor) &&
    actor.role !== UserRole.DOAN_TRUONG &&
    actor.role !== UserRole.DOAN_PHO
  ) {
    throw new ApiError(403, "Bạn không có quyền bổ nhiệm chức vụ (BR16).", "FORBIDDEN");
  }

  const position = await prisma.position.findUnique({ where: { id: data.positionId } });
  if (!position) {
    throw new ApiError(404, "Không tìm thấy chức vụ.", "NOT_FOUND");
  }
  if (position.scopeType !== data.scopeType) {
    throw new ApiError(
      400,
      "Phạm vi bổ nhiệm không khớp với chức vụ đã chọn.",
      "INVALID_SCOPE",
    );
  }

  const startDate = new Date(data.startDate);
  const endDate = data.endDate ? new Date(data.endDate) : null;
  if (endDate && endDate < startDate) {
    throw new ApiError(
      400,
      "Ngày kết thúc không được trước ngày bắt đầu (BR10).",
      "INVALID_DATE_RANGE",
    );
  }

  const scope = await resolveAssignmentScope(data, position.branchId, actor);
  await validateAssigneeEligibility(
    data.personId,
    position.targetType,
    data.scopeType,
    scope.teamId,
  );

  if (position.isExclusive) {
    await handleExclusivePositionConflicts({
      positionId: position.id,
      positionName: position.name,
      scopeType: data.scopeType,
      organizationId: scope.organizationId,
      branchId: scope.branchId,
      teamId: scope.teamId,
      startDate,
      endDate,
      replaceExisting: data.replaceExisting,
    });
  }

  const created = await prisma.positionAssignment.create({
    data: {
      personId: data.personId,
      positionId: position.id,
      scopeType: data.scopeType,
      organizationId: scope.organizationId,
      branchId: scope.branchId,
      teamId: scope.teamId,
      startDate,
      endDate,
      status: AssignmentStatus.ACTIVE,
      note: data.note || null,
      createdById: actor.id,
    },
    include: ASSIGNMENT_INCLUDE,
  });

  await syncAssignedUserRole(
    data.personId,
    data.scopeType,
    position.code,
    scope.branchId,
    scope.teamId,
  );

  await recordAuditLog({
    userId: actor.id,
    action: "ASSIGN_POSITION",
    entityType: "PositionAssignment",
    entityId: created.id,
    details: {
      personId: data.personId,
      position: position.name,
      scopeType: data.scopeType,
    },
  });

  return created;
}

export async function endPositionAssignment(
  id: string,
  data: { endDate: string; note?: string | null },
  actor: AuthUser,
) {
  if (!isUnitLevel(actor) && actor.role !== UserRole.DOAN_TRUONG) {
    throw new ApiError(403, "Bạn không có quyền miễn nhiệm chức vụ (BR16).", "FORBIDDEN");
  }

  const existing = await prisma.positionAssignment.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy phân công chức vụ.", "NOT_FOUND");
  }

  if (existing.branchId && !isUnitLevel(actor)) {
    assertBranchAccess(actor, existing.branchId);
  }

  const endDate = new Date(data.endDate);
  if (endDate < existing.startDate) {
    throw new ApiError(
      400,
      "Ngày kết thúc không được trước ngày bắt đầu (BR10).",
      "INVALID_DATE_RANGE",
    );
  }

  const updated = await prisma.positionAssignment.update({
    where: { id },
    data: {
      status: AssignmentStatus.ENDED,
      endDate,
      note: data.note !== undefined ? data.note : existing.note,
    },
    include: {
      person: { select: { id: true, fullName: true, phapDanh: true } },
      position: true,
    },
  });

  await syncUserRoleFromAssignments(existing.personId);

  await recordAuditLog({
    userId: actor.id,
    action: "END_POSITION",
    entityType: "PositionAssignment",
    entityId: updated.id,
    details: { endDate: data.endDate },
  });

  return updated;
}
