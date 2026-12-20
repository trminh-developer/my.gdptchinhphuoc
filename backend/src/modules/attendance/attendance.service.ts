import { ActivityScope, ActivityStatus, AttendanceStatus, DoanSinhStatus, UserRole } from "@prisma/client";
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

  const doanSinhs = await prisma.doanSinh.findMany({
    where: dsWhere,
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
    const missingDsIds = doanSinhs
      .filter((ds) => !recordMap.has(ds.id))
      .map((ds) => ds.id);
    const unmarkedIds = doanSinhs
      .map((ds) => recordMap.get(ds.id))
      .filter((rec): rec is NonNullable<typeof rec> => Boolean(rec && rec.status === AttendanceStatus.UNMARKED))
      .map((rec) => rec.id);

    if (missingDsIds.length > 0 || unmarkedIds.length > 0) {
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
            data: {
              status: AttendanceStatus.UNEXCUSED_ABSENT,
              reason: "Không điểm danh",
            },
          });
        }
      });

      const refreshed = await prisma.attendance.findMany({ where: { activityId } });
      recordMap.clear();
      for (const r of refreshed) {
        recordMap.set(r.doanSinhId, r);
      }
    }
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

  if (!isUnitLevel(actor)) {
    const targetIds = input.records.map((r) => r.doanSinhId);
    const targets = await prisma.doanSinh.findMany({
      where: { id: { in: targetIds } },
      select: { id: true, currentBranchId: true },
    });
    for (const t of targets) {
      assertBranchAccess(actor, t.currentBranchId);
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of input.records) {
      const existing = await tx.attendance.findUnique({
        where: {
          activityId_doanSinhId: {
            activityId: input.activityId,
            doanSinhId: item.doanSinhId,
          },
        },
      });

      if (existing) {
        if (existing.status !== item.status || existing.reason !== (item.reason ?? null)) {
          await tx.attendance.update({
            where: { id: existing.id },
            data: {
              status: item.status,
              reason: item.reason ?? null,
              markedById: actor.id,
            },
          });
          await tx.attendanceHistory.create({
            data: {
              attendanceId: existing.id,
              oldStatus: existing.status,
              newStatus: item.status,
              reason: item.reason ?? null,
              changedById: actor.id,
            },
          });
        }
      } else {
        const created = await tx.attendance.create({
          data: {
            activityId: input.activityId,
            doanSinhId: item.doanSinhId,
            status: item.status,
            reason: item.reason ?? null,
            markedById: actor.id,
          },
        });
        await tx.attendanceHistory.create({
          data: {
            attendanceId: created.id,
            oldStatus: null,
            newStatus: item.status,
            reason: item.reason ?? null,
            changedById: actor.id,
          },
        });
      }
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

  const qrBranchId = typeof payload.branchId === "string" ? payload.branchId : null;
  if (qrBranchId && doanSinh.currentBranchId !== qrBranchId) {
    throw new ApiError(403, "Mã QR này thuộc ngành khác, không áp dụng cho bạn.", "FORBIDDEN");
  }

  const activity = await prisma.activity.findUnique({
    where: { id: payload.activityId },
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
    });

    if (existing) {
      if (existing.status !== checkInStatus) {
        await tx.attendance.update({
          where: { id: existing.id },
          data: {
            status: checkInStatus,
            reason: checkInReason,
            markedById: actor.id,
          },
        });
        await tx.attendanceHistory.create({
          data: {
            attendanceId: existing.id,
            oldStatus: existing.status,
            newStatus: checkInStatus,
            reason: checkInReason,
            changedById: actor.id,
          },
        });
      }
    } else {
      const created = await tx.attendance.create({
        data: {
          activityId: activity.id,
          doanSinhId: doanSinh.id,
          status: checkInStatus,
          reason: checkInReason,
          markedById: actor.id,
        },
      });
      await tx.attendanceHistory.create({
        data: {
          attendanceId: created.id,
          oldStatus: null,
          newStatus: checkInStatus,
          reason: checkInReason,
          changedById: actor.id,
        },
      });
    }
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
