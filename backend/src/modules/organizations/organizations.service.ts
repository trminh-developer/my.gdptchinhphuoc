import { prisma } from "@/lib/prisma";
import {
  AssignmentStatus,
  DoanSinhStatus,
  HuynhTruongStatus,
} from "@prisma/client";

export async function getOrganizationOverview() {
  const org = await prisma.organization.findFirst({
    include: {
      branches: {
        orderBy: { displayOrder: "asc" },
        include: {
          teams: {
            orderBy: { displayOrder: "asc" },
            include: {
              _count: {
                select: {
                  currentDoanSinhs: {
                    where: { status: DoanSinhStatus.ACTIVE },
                  },
                },
              },
              positionAssignments: {
                where: { status: AssignmentStatus.ACTIVE },
                include: {
                  position: true,
                  person: {
                    select: { id: true, fullName: true, phapDanh: true },
                  },
                },
              },
            },
          },
          _count: {
            select: {
              currentDoanSinhs: {
                where: { status: DoanSinhStatus.ACTIVE },
              },
              huynhTruongs: {
                where: { status: HuynhTruongStatus.ACTIVE },
              },
            },
          },
          positionAssignments: {
            where: { status: AssignmentStatus.ACTIVE, teamId: null },
            include: {
              position: true,
              person: { select: { id: true, fullName: true, phapDanh: true } },
            },
          },
        },
      },
      positions: {
        where: {
          status: AssignmentStatus.ACTIVE,
          branchId: null,
          teamId: null,
        },
        include: {
          position: true,
          person: { select: { id: true, fullName: true, phapDanh: true } },
        },
      },
    },
  });

  if (!org) return null;

  // Compute vacant exclusive positions:
  // 5 Đoàn trưởng + 40 Team positions (20 primary + 20 deputy) + Gia Trưởng + Liên Đoàn Trưởng
  let vacantBranchLeaders = 0;
  let vacantTeamPositions = 0;

  const branches = org.branches.map((branch) => {
    const doanTruong =
      branch.positionAssignments.find(
        (a) => a.position.code === "DOAN_TRUONG",
      ) ?? null;
    const doanPhos = branch.positionAssignments.filter(
      (a) => a.position.code === "DOAN_PHO",
    );
    if (!doanTruong) vacantBranchLeaders++;

    const teams = branch.teams.map((team) => {
      const leader =
        team.positionAssignments.find((a) => a.position.isPrimary) ?? null;
      const deputy =
        team.positionAssignments.find((a) => !a.position.isPrimary) ?? null;
      if (!leader) vacantTeamPositions++;
      if (!deputy) vacantTeamPositions++;

      return {
        id: team.id,
        code: team.code,
        name: team.name,
        displayOrder: team.displayOrder,
        activeDoanSinhCount: team._count.currentDoanSinhs,
        leader,
        deputy,
      };
    });

    return {
      id: branch.id,
      code: branch.code,
      name: branch.name,
      genderGroup: branch.genderGroup,
      teamLeaderTitle: branch.teamLeaderTitle,
      teamDeputyTitle: branch.teamDeputyTitle,
      displayOrder: branch.displayOrder,
      activeDoanSinhCount: branch._count.currentDoanSinhs,
      activeHuynhTruongCount: branch._count.huynhTruongs,
      doanTruong,
      doanPhos,
      teams,
    };
  });

  return {
    id: org.id,
    code: org.code,
    name: org.name,
    address: org.address,
    foundedYear: org.foundedYear,
    description: org.description,
    unitAssignments: org.positions,
    branches,
    summary: {
      totalBranches: branches.length,
      totalTeams: branches.reduce((acc, b) => acc + b.teams.length, 0),
      vacantBranchLeaders,
      vacantTeamPositions,
      totalVacantPositions: vacantBranchLeaders + vacantTeamPositions,
    },
  };
}
