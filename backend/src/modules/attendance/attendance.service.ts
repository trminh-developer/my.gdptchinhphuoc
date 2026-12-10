import { ActivityScope, AttendanceStatus, DoanSinhStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import { AuthUser } from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

export async function getAttendanceByActivity(activityId: string, branchId?: string) {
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
  if (branchId) {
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
      status: rec?.status ?? AttendanceStatus.UNMARKED,
      reason: rec?.reason ?? "",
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
  const activity = await prisma.activity.findUnique({ where: { id: input.activityId } });
  if (!activity) {
    throw new ApiError(404, "Không tìm thấy hoạt động.", "NOT_FOUND");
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

  return getAttendanceByActivity(input.activityId);
}
