import { AssignmentStatus, AttendanceStatus, DoanSinhStatus, HuynhTruongStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function calculateAttendanceRate(records: { status: AttendanceStatus }[]): number {
  let marked = 0;
  let presentOrLate = 0;
  for (const r of records) {
    if (r.status === AttendanceStatus.UNMARKED) continue;
    marked += 1;
    if (r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE) {
      presentOrLate += 1;
    }
  }
  return marked > 0 ? Math.round((presentOrLate / marked) * 100) : 0;
}

function countBranchVacantPositions(branch: {
  positionAssignments: { position: { code: string } }[];
  teams: { positionAssignments: { position: { isPrimary: boolean } }[] }[];
}): number {
  const hasDoanTruong = branch.positionAssignments.some(
    (pa) => pa.position.code === "DOAN_TRUONG",
  );
  let vacant = hasDoanTruong ? 0 : 1;
  for (const team of branch.teams) {
    const hasLeader = team.positionAssignments.some((pa) => pa.position.isPrimary);
    const hasDeputy = team.positionAssignments.some((pa) => !pa.position.isPrimary);
    if (!hasLeader) vacant += 1;
    if (!hasDeputy) vacant += 1;
  }
  return vacant;
}

function groupAttendancesByBranch(
  attendances: { status: AttendanceStatus; doanSinh: { currentBranchId: string } }[],
) {
  const byBranch = new Map<string, { status: AttendanceStatus }[]>();
  for (const a of attendances) {
    const list = byBranch.get(a.doanSinh.currentBranchId);
    if (list) {
      list.push(a);
    } else {
      byBranch.set(a.doanSinh.currentBranchId, [a]);
    }
  }
  return byBranch;
}

export async function getReportsSummary() {
  const [
    branches,
    totalDoanSinh,
    activeDoanSinh,
    totalHuynhTruong,
    activeHuynhTruong,
    totalActivities,
    attendances,
    recentTransfers,
  ] = await Promise.all([
    prisma.branch.findMany({
      orderBy: { displayOrder: "asc" },
      include: {
        teams: {
          orderBy: { displayOrder: "asc" },
          include: {
            _count: { select: { currentDoanSinhs: true } },
            positionAssignments: {
              where: { status: AssignmentStatus.ACTIVE },
              include: { position: true },
            },
          },
        },
        _count: {
          select: {
            currentDoanSinhs: true,
            huynhTruongs: true,
            teams: true,
          },
        },
        positionAssignments: {
          where: { status: AssignmentStatus.ACTIVE },
          include: { position: true },
        },
      },
    }),
    prisma.doanSinh.count(),
    prisma.doanSinh.count({ where: { status: DoanSinhStatus.ACTIVE } }),
    prisma.huynhTruong.count(),
    prisma.huynhTruong.count({ where: { status: HuynhTruongStatus.ACTIVE } }),
    prisma.activity.count(),
    prisma.attendance.findMany({
      select: {
        status: true,
        doanSinh: { select: { currentBranchId: true } },
      },
    }),
    prisma.membershipHistory.count(),
  ]);

  const attendanceByBranch = groupAttendancesByBranch(attendances);

  const branchStats = branches.map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    teamCount: b._count.teams,
    doanSinhCount: b._count.currentDoanSinhs,
    huynhTruongCount: b._count.huynhTruongs,
    vacantPositions: countBranchVacantPositions(b),
    attendanceRate: calculateAttendanceRate(attendanceByBranch.get(b.id) ?? []),
  }));

  return {
    overview: {
      totalDoanSinh,
      activeDoanSinh,
      totalHuynhTruong,
      activeHuynhTruong,
      totalBranches: branches.length,
      totalTeams: branches.reduce((acc, b) => acc + b._count.teams, 0),
      totalActivities,
      overallAttendanceRate: calculateAttendanceRate(attendances),
      totalTransfers: recentTransfers,
      totalVacantPositions: branchStats.reduce((acc, b) => acc + b.vacantPositions, 0),
    },
    branchStats,
  };
}
