import {
  ActivityScope,
  ActivityStatus,
  AttendanceStatus,
  DoanSinhStatus,
  Prisma,
  UserRole,
} from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import { AuthUser, assertBranchAccess, isUnitLevel, requireRoles } from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";
import { JWT_SECRET } from "@/config/constants";
import { syncActivityStatuses } from "@/modules/activities/activities.service";

const ATTENDANCE_LATE_GRACE_MS = 10 * 60 * 1000;

export function resolveQrAttendanceStatus(
  activityStartTime: Date | string,
  now: Date = new Date(),
): AttendanceStatus {
  const startMs = new Date(activityStartTime).getTime();
  if (Number.isNaN(startMs)) return AttendanceStatus.PRESENT;
  return now.getTime() > startMs + ATTENDANCE_LATE_GRACE_MS
    ? AttendanceStatus.LATE
    : AttendanceStatus.PRESENT;
}

const ATTENDANCE_MANAGER_ROLES: UserRole[] = [
  UserRole.ADMIN,
  UserRole.GIA_TRUONG,
  UserRole.BAN_THUONG_VU,
  UserRole.DOAN_TRUONG,
  UserRole.DOAN_PHO,
];

function buildScopedDoanSinhWhere(
  actor: AuthUser,
  activity: { scopeType: ActivityScope; branchId: string | null; teamId: string | null },
  branchId?: string,
): Record<string, unknown> {
  const dsWhere: Record<string, unknown> = { status: DoanSinhStatus.ACTIVE };

  if (actor.role === UserRole.DOAN_SINH) {
    dsWhere.personId = actor.personId ?? "__no_person__";
  } else if (actor.role === UserRole.DOAN_TRUONG || actor.role === UserRole.DOAN_PHO) {
    dsWhere.currentBranchId = actor.branchId ?? "__no_branch__";
  } else if (actor.role === UserRole.PHU_TRACH_DOI) {
    if (actor.teamId) {
      dsWhere.currentTeamId = actor.teamId;
    } else {
      dsWhere.currentBranchId = actor.branchId ?? "__no_branch__";
    }
  } else if (branchId) {
    dsWhere.currentBranchId = branchId;
  } else if (activity.scopeType === ActivityScope.BRANCH && activity.branchId) {
    dsWhere.currentBranchId = activity.branchId;
  } else if (activity.scopeType === ActivityScope.TEAM && activity.teamId) {
    dsWhere.currentTeamId = activity.teamId;
  }

  return dsWhere;
}

async function finalizeCompletedActivityAttendance(
  activityId: string,
  doanSinhIds: string[],
  recordMap: Map<string, { id: string; doanSinhId: string; status: AttendanceStatus; reason: string | null }>,
) {
  const missingDsIds = doanSinhIds.filter((id) => !recordMap.has(id));
  const unmarkedIds = doanSinhIds
    .map((id) => recordMap.get(id))
    .filter((rec): rec is NonNullable<typeof rec> => Boolean(rec && rec.status === AttendanceStatus.UNMARKED))
    .map((rec) => rec.id);

  if (missingDsIds.length === 0 && unmarkedIds.length === 0) return;

  await prisma.$transaction(async (tx) => {
    if (missingDsIds.length > 0) {
      await tx.attendance.createMany({
        data: missingDsIds.map((doanSinhId) => ({
          activityId,
          doanSinhId,
          status: AttendanceStatus.UNEXCUSED_ABSENT,
          reason: "Không điểm danh",
        })),
        skipDuplicates: true,
      });
    }
    if (unmarkedIds.length > 0) {
      await tx.attendance.updateMany({
        where: { id: { in: unmarkedIds } },
        data: { status: AttendanceStatus.UNEXCUSED_ABSENT, reason: "Không điểm danh" },
      });
    }
  });

  const refreshed = await prisma.attendance.findMany({ where: { activityId } });
  recordMap.clear();
  for (const r of refreshed) {
    recordMap.set(r.doanSinhId, r);
  }
}

async function upsertAttendanceRecordWithHistory(
  tx: Prisma.TransactionClient,
  params: {
    existing: { id: string; status: AttendanceStatus; reason: string | null } | undefined;
    activityId: string;
    doanSinhId: string;
    status: AttendanceStatus;
    reason: string | null;
    actorId: string;
    skipIfSameReason?: boolean;
  },
) {
  if (params.existing) {
    const statusChanged = params.existing.status !== params.status;
    const reasonChanged = !params.skipIfSameReason && params.existing.reason !== params.reason;
    if (!statusChanged && !reasonChanged) return;

    await tx.attendance.update({
      where: { id: params.existing.id },
      data: {
        status: params.status,
        reason: params.reason,
        markedById: params.actorId,
      },
    });
    await tx.attendanceHistory.create({
      data: {
        attendanceId: params.existing.id,
        oldStatus: params.existing.status,
        newStatus: params.status,
        reason: params.reason,
        changedById: params.actorId,
      },
    });
    return;
  }

  const created = await tx.attendance.create({
    data: {
      activityId: params.activityId,
      doanSinhId: params.doanSinhId,
      status: params.status,
      reason: params.reason,
      markedById: params.actorId,
    },
  });
  await tx.attendanceHistory.create({
    data: {
      attendanceId: created.id,
      oldStatus: null,
      newStatus: params.status,
      reason: params.reason,
      changedById: params.actorId,
    },
  });
}

async function verifyAttendanceQrToken(token: string) {
  let payload: Record<string, unknown>;
  try {
    const verified = await jwtVerify(token, JWT_SECRET);
    payload = verified.payload as Record<string, unknown>;
  } catch {
    throw new ApiError(
      400,
      "Mã QR điểm danh không hợp lệ hoặc đã hết hạn (tối đa 15 phút).",
      "INVALID_OR_EXPIRED_QR",
    );
  }

  if (payload.purpose !== "ATTENDANCE_QR" || typeof payload.activityId !== "string") {
    throw new ApiError(400, "Mã QR không đúng định dạng điểm danh.", "INVALID_QR");
  }

  return {
    activityId: payload.activityId,
    branchId: typeof payload.branchId === "string" ? payload.branchId : null,
  };
}

export async function getAttendanceByActivity(
  actor: AuthUser,
  activityId: string,
  branchId?: string,
) {
  await syncActivityStatuses();

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      branch: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
  });

  if (!activity) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
  }

  const doanSinhs = await prisma.doanSinh.findMany({
    where: buildScopedDoanSinhWhere(actor, activity, branchId),
    include: {
      person: { select: { fullName: true, phapDanh: true } },
      currentBranch: { select: { id: true, name: true } },
      currentTeam: { select: { id: true, name: true } },
    },
    orderBy: [{ currentBranch: { displayOrder: "asc" } }, { code: "asc" }],
  });

  const existingRecords = await prisma.attendance.findMany({
    where: { activityId },
  });
  const recordMap = new Map(existingRecords.map((r) => [r.doanSinhId, r]));

  const isCompleted = activity.status === ActivityStatus.COMPLETED;
  if (isCompleted) {
    await finalizeCompletedActivityAttendance(
      activityId,
      doanSinhs.map((ds) => ds.id),
      recordMap,
    );
  }

  const rows = doanSinhs.map((ds) => {
    const rec = recordMap.get(ds.id);
    return {
      id: rec?.id ?? `${activityId}_${ds.id}`,
      activityId,
      doanSinhId: ds.id,
      doanSinhCode: ds.code,
      doanSinhName: ds.person.fullName,
      phapDanh: ds.person.phapDanh,
      branchId: ds.currentBranchId,
      branchName: ds.currentBranch.name,
      teamId: ds.currentTeamId,
      teamName: ds.currentTeam?.name ?? "—",
      status: rec?.status ?? (isCompleted ? AttendanceStatus.UNEXCUSED_ABSENT : AttendanceStatus.UNMARKED),
      reason: rec?.reason ?? (isCompleted ? "Không điểm danh" : ""),
    };
  });

  return { activity, records: rows };
}

export async function batchMarkAttendance(
  actor: AuthUser,
  input: {
    activityId: string;
    records: { doanSinhId: string; status: AttendanceStatus; reason?: string | null }[];
  },
) {
  requireRoles(actor, ATTENDANCE_MANAGER_ROLES);

  const activity = await prisma.activity.findUnique({ where: { id: input.activityId } });
  if (!activity) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
  }

  const targetIds = input.records.map((r) => r.doanSinhId);
  if (!isUnitLevel(actor)) {
    const targets = await prisma.doanSinh.findMany({
      where: { id: { in: targetIds } },
      select: { id: true, currentBranchId: true },
    });
    for (const t of targets) {
      assertBranchAccess(actor, t.currentBranchId);
    }
  }

  await prisma.$transaction(async (tx) => {
    const existingList = await tx.attendance.findMany({
      where: { activityId: input.activityId, doanSinhId: { in: targetIds } },
      select: { id: true, doanSinhId: true, status: true, reason: true },
    });
    const existingByDs = new Map(existingList.map((e) => [e.doanSinhId, e]));

    for (const item of input.records) {
      await upsertAttendanceRecordWithHistory(tx, {
        existing: existingByDs.get(item.doanSinhId),
        activityId: input.activityId,
        doanSinhId: item.doanSinhId,
        status: item.status,
        reason: item.reason ?? null,
        actorId: actor.id,
      });
    }
  });

  await recordAuditLog({
    userId: actor.id,
    action: "MARK_ATTENDANCE",
    entityType: "Activity",
    entityId: input.activityId,
    details: { count: input.records.length, activityTitle: activity.title },
  });

  return getAttendanceByActivity(actor, input.activityId);
}

export async function createAttendanceQr(
  actor: AuthUser,
  input: { activityId: string; branchId?: string | null; ttlMinutes?: number },
) {
  requireRoles(actor, ATTENDANCE_MANAGER_ROLES);

  const activity = await prisma.activity.findUnique({
    where: { id: input.activityId },
    select: { id: true, code: true, title: true, scopeType: true, branchId: true },
  });
  if (!activity) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
  }

  let scopedBranchId: string | null = input.branchId || null;
  if (!isUnitLevel(actor)) {
    if (!actor.branchId) {
      throw new ApiError(403, "Tài khoản chưa được gán ngành quản lý.", "FORBIDDEN");
    }
    if (activity.scopeType === ActivityScope.BRANCH && activity.branchId) {
      assertBranchAccess(actor, activity.branchId);
    }
    scopedBranchId = actor.branchId;
  }

  const ttlMinutes = Math.min(15, Math.max(1, input.ttlMinutes ?? 15));
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  const token = await new SignJWT({
    purpose: "ATTENDANCE_QR",
    activityId: activity.id,
    branchId: scopedBranchId,
    createdById: actor.id,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlMinutes}m`)
    .sign(JWT_SECRET);

  await recordAuditLog({
    userId: actor.id,
    action: "CREATE_ATTENDANCE_QR",
    entityType: "Activity",
    entityId: activity.id,
    details: { ttlMinutes, scopedBranchId, expiresAt: expiresAt.toISOString() },
  });

  return {
    token,
    activityId: activity.id,
    activityCode: activity.code,
    activityTitle: activity.title,
    branchId: scopedBranchId,
    ttlMinutes,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function checkInWithQr(actor: AuthUser, token: string) {
  const qrPayload = await verifyAttendanceQrToken(token);

  if (!actor.personId) {
    throw new ApiError(403, "Tài khoản chưa liên kết hồ sơ Đoàn sinh.", "FORBIDDEN");
  }

  const doanSinh = await prisma.doanSinh.findUnique({
    where: { personId: actor.personId },
    include: {
      person: { select: { fullName: true } },
      currentBranch: { select: { name: true } },
    },
  });
  if (!doanSinh || doanSinh.status !== DoanSinhStatus.ACTIVE) {
    throw new ApiError(403, "Chỉ Đoàn sinh đang sinh hoạt mới có thể tự điểm danh qua QR.", "FORBIDDEN");
  }

  if (qrPayload.branchId && doanSinh.currentBranchId !== qrPayload.branchId) {
    throw new ApiError(403, "Mã QR này thuộc ngành khác, không áp dụng cho bạn.", "FORBIDDEN");
  }

  const activity = await prisma.activity.findUnique({
    where: { id: qrPayload.activityId },
    select: { id: true, code: true, title: true, startTime: true },
  });
  if (!activity) {
    throw new ApiError(404, "Hoạt động của mã QR không tồn tại.", "NOT_FOUND");
  }

  const checkInStatus = resolveQrAttendanceStatus(activity.startTime);
  const checkInReason =
    checkInStatus === AttendanceStatus.LATE
      ? "Điểm danh qua mã QR (trễ > 10 phút)"
      : "Điểm danh qua mã QR";

  await prisma.$transaction(async (tx) => {
    const existing = await tx.attendance.findUnique({
      where: {
        activityId_doanSinhId: {
          activityId: activity.id,
          doanSinhId: doanSinh.id,
        },
      },
      select: { id: true, status: true, reason: true },
    });

    await upsertAttendanceRecordWithHistory(tx, {
      existing: existing ?? undefined,
      activityId: activity.id,
      doanSinhId: doanSinh.id,
      status: checkInStatus,
      reason: checkInReason,
      actorId: actor.id,
      skipIfSameReason: true,
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: "QR_CHECKIN",
    entityType: "Activity",
    entityId: activity.id,
    details: { doanSinhId: doanSinh.id, doanSinhCode: doanSinh.code, status: checkInStatus },
  });

  return {
    activityId: activity.id,
    activityCode: activity.code,
    activityTitle: activity.title,
    doanSinhId: doanSinh.id,
    doanSinhName: doanSinh.person.fullName,
    status: checkInStatus,
  };
}
