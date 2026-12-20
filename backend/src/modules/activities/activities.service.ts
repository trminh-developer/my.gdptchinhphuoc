import { ActivityScope, ActivityStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import { AuthUser, isUnitLevel } from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";
import { notifyUsersForNewActivity } from "@/modules/notifications/notifications.service";

const DEFAULT_ACTIVITY_DURATION_MS = 2 * 60 * 60 * 1000;

export function resolveActivityStatus(
  currentStatus: ActivityStatus,
  startTime: Date | string,
  endTime?: Date | string | null,
  now: Date = new Date(),
): ActivityStatus {
  if (currentStatus === ActivityStatus.CANCELLED) {
    return ActivityStatus.CANCELLED;
  }

  const startMs = new Date(startTime).getTime();
  if (Number.isNaN(startMs)) {
    return currentStatus;
  }

  const endMs = endTime ? new Date(endTime).getTime() : startMs + DEFAULT_ACTIVITY_DURATION_MS;
  const effectiveEndMs = Number.isNaN(endMs) ? startMs + DEFAULT_ACTIVITY_DURATION_MS : endMs;
  const nowMs = now.getTime();

  if (currentStatus === ActivityStatus.PLANNED) {
    if (nowMs >= effectiveEndMs) return ActivityStatus.COMPLETED;
    if (nowMs >= startMs) return ActivityStatus.ONGOING;
    return ActivityStatus.PLANNED;
  }

  if (currentStatus === ActivityStatus.ONGOING && nowMs >= effectiveEndMs) {
    return ActivityStatus.COMPLETED;
  }

  return currentStatus;
}

export async function syncActivityStatuses(now: Date = new Date()) {
  const defaultCutoff = new Date(now.getTime() - DEFAULT_ACTIVITY_DURATION_MS);

  await prisma.activity.updateMany({
    where: {
      status: { in: [ActivityStatus.PLANNED, ActivityStatus.ONGOING] },
      OR: [
        { endTime: { lte: now } },
        { endTime: null, startTime: { lte: defaultCutoff } },
      ],
    },
    data: { status: ActivityStatus.COMPLETED },
  });

  await prisma.activity.updateMany({
    where: {
      status: ActivityStatus.PLANNED,
      startTime: { lte: now },
      OR: [
        { endTime: { gt: now } },
        { endTime: null, startTime: { gt: defaultCutoff } },
      ],
    },
    data: { status: ActivityStatus.ONGOING },
  });
}

function assertCanManageActivities(actor: AuthUser) {
  if (actor.role === UserRole.DOAN_SINH) {
    throw new ApiError(
      403,
      "Đoàn sinh chỉ được xem hoạt động, không có quyền tạo/sửa/xóa.",
      "FORBIDDEN",
    );
  }
}

export async function listActivities(user: AuthUser, filter?: { branchId?: string; status?: ActivityStatus }) {
  await syncActivityStatuses();

  const where: Record<string, unknown> = {};
  if (filter?.branchId) where.branchId = filter.branchId;
  if (filter?.status) where.status = filter.status;

  if (!isUnitLevel(user) && user.branchId) {
    where.OR = [
      { scopeType: ActivityScope.UNIT },
      { branchId: user.branchId },
    ];
  }

  return prisma.activity.findMany({
    where,
    include: {
      organization: { select: { id: true, name: true } },
      branch: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, code: true, name: true } },
      picPerson: { select: { id: true, fullName: true, phapDanh: true } },
      _count: { select: { attendances: true } },
    },
    orderBy: { startTime: "desc" },
  });
}

export async function createActivity(
  actor: AuthUser,
  input: {
    code: string;
    title: string;
    description?: string | null;
    scopeType: ActivityScope;
    organizationId?: string | null;
    branchId?: string | null;
    teamId?: string | null;
    startTime: string;
    endTime?: string | null;
    location?: string | null;
    picPersonId?: string | null;
    status?: ActivityStatus;
  },
) {
  let orgId = input.organizationId ?? null;
  assertCanManageActivities(actor);
  if (input.scopeType === ActivityScope.UNIT && !orgId) {
    const org = await prisma.organization.findFirst();
    orgId = org?.id ?? null;
  }

  const startDate = new Date(input.startTime);
  const endDate = input.endTime ? new Date(input.endTime) : null;
  if (endDate && endDate < startDate) {
    throw new ApiError(
      400,
      "Thời gian kết thúc phải sau thời gian bắt đầu.",
      "VALIDATION_ERROR",
    );
  }

  const resolvedStatus = resolveActivityStatus(
    input.status ?? ActivityStatus.PLANNED,
    startDate,
    endDate,
  );

  const activity = await prisma.activity.create({
    data: {
      code: input.code,
      title: input.title,
      description: input.description ?? null,
      scopeType: input.scopeType,
      organizationId: orgId,
      branchId: input.branchId ?? null,
      teamId: input.teamId ?? null,
      startTime: startDate,
      endTime: endDate,
      location: input.location ?? null,
      picPersonId: input.picPersonId ?? null,
      status: resolvedStatus,
      createdById: actor.id,
    },
    include: {
      branch: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, code: true, name: true } },
      picPerson: { select: { id: true, fullName: true, phapDanh: true } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_ACTIVITY",
    entityType: "Activity",
    entityId: activity.id,
    details: { code: activity.code, title: activity.title },
  });

  try {
    await notifyUsersForNewActivity(activity, actor.id);
  } catch (err) {
    console.error("Failed to create activity notifications:", err);
  }

  return activity;
}

export async function updateActivity(
  actor: AuthUser,
  id: string,
  input: Partial<{
    code: string;
    title: string;
    description: string | null;
    scopeType: ActivityScope;
    branchId: string | null;
    teamId: string | null;
    startTime: string;
    endTime: string | null;
    location: string | null;
    picPersonId: string | null;
    status: ActivityStatus;
  }>,
) {
  assertCanManageActivities(actor);
  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
  }

  const nextStartTime =
    input.startTime !== undefined ? new Date(input.startTime) : existing.startTime;
  const nextEndTime =
    input.endTime !== undefined
      ? input.endTime
        ? new Date(input.endTime)
        : null
      : existing.endTime;

  if (nextEndTime && nextEndTime < nextStartTime) {
    throw new ApiError(
      400,
      "Thời gian kết thúc phải sau thời gian bắt đầu.",
      "VALIDATION_ERROR",
    );
  }

  const nextStatus = resolveActivityStatus(
    input.status ?? existing.status,
    nextStartTime,
    nextEndTime,
  );

  const updated = await prisma.activity.update({
    where: { id },
    data: {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.scopeType !== undefined ? { scopeType: input.scopeType } : {}),
      ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
      ...(input.teamId !== undefined ? { teamId: input.teamId } : {}),
      ...(input.startTime !== undefined ? { startTime: nextStartTime } : {}),
      ...(input.endTime !== undefined ? { endTime: nextEndTime } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.picPersonId !== undefined ? { picPersonId: input.picPersonId } : {}),
      status: nextStatus,
    },
    include: {
      branch: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, code: true, name: true } },
      picPerson: { select: { id: true, fullName: true, phapDanh: true } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: "UPDATE_ACTIVITY",
    entityType: "Activity",
    entityId: id,
    details: { title: updated.title, status: updated.status },
  });

  return updated;
}

export async function deleteActivity(actor: AuthUser, id: string) {
  assertCanManageActivities(actor);
  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
  }

  await prisma.$transaction(async (tx) => {
    const attendances = await tx.attendance.findMany({ where: { activityId: id }, select: { id: true } });
    if (attendances.length > 0) {
      await tx.attendanceHistory.deleteMany({
        where: { attendanceId: { in: attendances.map((a) => a.id) } },
      });
      await tx.attendance.deleteMany({ where: { activityId: id } });
    }
    await tx.notification.deleteMany({ where: { entityId: id } });
    await tx.activity.delete({ where: { id } });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "DELETE_ACTIVITY",
    entityType: "Activity",
    entityId: id,
    details: { code: existing.code, title: existing.title },
  });

  return { deleted: true };
}
