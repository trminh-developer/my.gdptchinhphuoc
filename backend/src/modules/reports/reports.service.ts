import { AssignmentStatus, AttendanceStatus, DoanSinhStatus, HuynhTruongStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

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

  const branchStats = branches.map((b) => {
    const branchAttendances = attendances.filter((a) => a.doanSinh.currentBranchId === b.id);
    const marked = branchAttendances.filter((a) => a.status !== AttendanceStatus.UNMARKED);
    const presentOrLate = marked.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
    );
    const attendanceRate =
      marked.length > 0 ? Math.round((presentOrLate.length / marked.length) * 100) : 0;

    const hasDoanTruong = b.positionAssignments.some((pa) => pa.position.code === "DOAN_TRUONG");
    let vacantPositions = hasDoanTruong ? 0 : 1;
    for (const t of b.teams) {
      const hasLeader = t.positionAssignments.some((pa) => pa.position.isPrimary);
      const hasDeputy = t.positionAssignments.some((pa) => !pa.position.isPrimary);
      if (!hasLeader) vacantPositions += 1;
      if (!hasDeputy) vacantPositions += 1;
    }

    return {
      id: b.id,
      code: b.code,
      name: b.name,
      teamCount: b._count.teams,
      doanSinhCount: b._count.currentDoanSinhs,
      huynhTruongCount: b._count.huynhTruongs,
      vacantPositions,
      attendanceRate,
    };
  });

  const markedTotal = attendances.filter((a) => a.status !== AttendanceStatus.UNMARKED);
  const presentTotal = markedTotal.filter(
    (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
  );
  const overallAttendanceRate =
    markedTotal.length > 0 ? Math.round((presentTotal.length / markedTotal.length) * 100) : 0;

  return {
    overview: {
      totalDoanSinh,
      activeDoanSinh,
      totalHuynhTruong,
      activeHuynhTruong,
      totalBranches: branches.length,
      totalTeams: branches.reduce((acc, b) => acc + b._count.teams, 0),
      totalActivities,
      overallAttendanceRate,
      totalTransfers: recentTransfers,
      totalVacantPositions: branchStats.reduce((acc, b) => acc + b.vacantPositions, 0),
    },
    branchStats,
  };
}
