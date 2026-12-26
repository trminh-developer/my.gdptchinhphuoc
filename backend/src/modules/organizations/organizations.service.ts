import { prisma } from "@/lib/prisma";
import {
  AssignmentStatus,
  DoanSinhStatus,
  HuynhTruongStatus,
} from "@prisma/client";

const ACTIVE_ASSIGNMENT_INCLUDE = {
  where: { status: AssignmentStatus.ACTIVE },
  include: {
    position: true,
    person: { select: { id: true, fullName: true, phapDanh: true } },
  },
} as const;

async function fetchOrganizationTree() {
  return prisma.organization.findFirst({
    include: {
      branches: {
        orderBy: { displayOrder: "asc" },
        include: {
          teams: {
            orderBy: { displayOrder: "asc" },
            include: {
              _count: {
                select: {
                  currentDoanSinhs: { where: { status: DoanSinhStatus.ACTIVE } },
                },
              },
              positionAssignments: ACTIVE_ASSIGNMENT_INCLUDE,
            },
          },
          _count: {
            select: {
              currentDoanSinhs: { where: { status: DoanSinhStatus.ACTIVE } },
              huynhTruongs: { where: { status: HuynhTruongStatus.ACTIVE } },
            },
          },
          positionAssignments: {
            where: { status: AssignmentStatus.ACTIVE, teamId: null },
            include: ACTIVE_ASSIGNMENT_INCLUDE.include,
          },
        },
      },
      positions: {
        where: {
          status: AssignmentStatus.ACTIVE,
          branchId: null,
          teamId: null,
        },
        include: ACTIVE_ASSIGNMENT_INCLUDE.include,
      },
    },
  });
}

type OrgTree = NonNullable<Awaited<ReturnType<typeof fetchOrganizationTree>>>;
type BranchNode = OrgTree["branches"][number];
type TeamNode = BranchNode["teams"][number];

function mapTeamOverview(team: TeamNode) {
  const leader = team.positionAssignments.find((a) => a.position.isPrimary) ?? null;
  const deputy = team.positionAssignments.find((a) => !a.position.isPrimary) ?? null;
  const vacantCount = (leader ? 0 : 1) + (deputy ? 0 : 1);

  return {
    vacantCount,
    team: {
      id: team.id,
      code: team.code,
      name: team.name,
      displayOrder: team.displayOrder,
      activeDoanSinhCount: team._count.currentDoanSinhs,
      leader,
      deputy,
    },
  };
}

function mapBranchOverview(branch: BranchNode) {
  const doanTruong =
    branch.positionAssignments.find((a) => a.position.code === "DOAN_TRUONG") ?? null;
  const doanPhos = branch.positionAssignments.filter(
    (a) => a.position.code === "DOAN_PHO",
  );

  let vacantTeamPositions = 0;
  const teams = branch.teams.map((t) => {
    const mapped = mapTeamOverview(t);
    vacantTeamPositions += mapped.vacantCount;
    return mapped.team;
  });

  return {
    vacantBranchLeader: doanTruong ? 0 : 1,
    vacantTeamPositions,
    branch: {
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
    },
  };
}

export async function getOrganizationOverview() {
  const org = await fetchOrganizationTree();
  if (!org) return null;

  let vacantBranchLeaders = 0;
  let vacantTeamPositions = 0;

  const branches = org.branches.map((b) => {
    const mapped = mapBranchOverview(b);
    vacantBranchLeaders += mapped.vacantBranchLeader;
    vacantTeamPositions += mapped.vacantTeamPositions;
    return mapped.branch;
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
