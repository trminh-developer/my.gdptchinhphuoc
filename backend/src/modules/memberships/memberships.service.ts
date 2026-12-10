import { AssignmentStatus, PositionScope, TransferType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
  isUnitLevel,
} from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

export async function listMembershipHistories(
  doanSinhId?: string,
  branchId?: string,
) {
  return prisma.membershipHistory.findMany({
    where: {
      ...(doanSinhId ? { doanSinhId } : {}),
      ...(branchId ? { branchId } : {}),
    },
    include: {
      doanSinh: {
        select: {
          id: true,
          code: true,
          person: { select: { fullName: true, phapDanh: true } },
        },
      },
      branch: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
}

export async function transferTeam(
  data: {
    doanSinhId: string;
    newTeamId: string;
    transferDate?: string;
    reason?: string;
  },
  actor: AuthUser,
) {
  const ds = await prisma.doanSinh.findUnique({
    where: { id: data.doanSinhId },
    include: { person: true },
  });
  if (!ds) {
    throw new ApiError(404, "Không tìm thấy Đoàn sinh.", "NOT_FOUND");
  }

  assertBranchAccess(actor, ds.currentBranchId);

  const newTeam = await prisma.team.findUnique({
    where: { id: data.newTeamId },
  });
  if (!newTeam) {
    throw new ApiError(404, "Không tìm thấy đội mới.", "NOT_FOUND");
  }

  // BR12: Chuyển đội phải thuộc cùng ngành
  if (newTeam.branchId !== ds.currentBranchId) {
    throw new ApiError(
      400,
      "Chuyển đội phải thuộc cùng ngành hiện tại (BR12).",
      "DIFFERENT_BRANCH",
    );
  }

  if (ds.currentTeamId === data.newTeamId) {
    throw new ApiError(400, "Đoàn sinh hiện đã thuộc đội này.", "SAME_TEAM");
  }

  const transferDate = data.transferDate
    ? new Date(data.transferDate)
    : new Date();

  const result = await prisma.$transaction(async (tx) => {
    // End old membership history (BR14: preserve history)
    await tx.membershipHistory.updateMany({
      where: { doanSinhId: ds.id, isCurrent: true },
      data: { isCurrent: false, endDate: transferDate },
    });

    const newHistory = await tx.membershipHistory.create({
      data: {
        doanSinhId: ds.id,
        branchId: ds.currentBranchId,
        teamId: newTeam.id,
        startDate: transferDate,
        transferType: TransferType.TEAM_TRANSFER,
        reason: data.reason || "Điều chuyển đội trong ngành",
        isCurrent: true,
        createdById: actor.id,
      },
      include: {
        branch: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
    });

    await tx.doanSinh.update({
      where: { id: ds.id },
      data: { currentTeamId: newTeam.id },
    });

    // End active TEAM position assignments in the old team
    await tx.positionAssignment.updateMany({
      where: {
        personId: ds.personId,
        scopeType: PositionScope.TEAM,
        status: AssignmentStatus.ACTIVE,
      },
      data: {
        status: AssignmentStatus.ENDED,
        endDate: transferDate,
        note: data.reason || "Kết thúc do chuyển đội",
      },
    });

    // Sync linked User teamId
    await tx.user.updateMany({
      where: { personId: ds.personId },
      data: { teamId: newTeam.id },
    });

    return newHistory;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "TRANSFER_TEAM",
    entityType: "DoanSinh",
    entityId: ds.id,
    details: {
      oldTeamId: ds.currentTeamId,
      newTeamId: newTeam.id,
      reason: data.reason,
    },
  });

  return result;
}

export async function transferBranch(
  data: {
    doanSinhId: string;
    newBranchId: string;
    newTeamId: string;
    transferDate?: string;
    reason?: string;
  },
  actor: AuthUser,
) {
  if (
    !isUnitLevel(actor) &&
    actor.role !== UserRole.DOAN_TRUONG &&
    actor.role !== UserRole.DOAN_PHO
  ) {
    throw new ApiError(
      403,
      "Bạn không có quyền thực hiện chuyển ngành (BR16).",
      "FORBIDDEN",
    );
  }

  const ds = await prisma.doanSinh.findUnique({
    where: { id: data.doanSinhId },
    include: { person: true },
  });
  if (!ds) {
    throw new ApiError(404, "Không tìm thấy Đoàn sinh.", "NOT_FOUND");
  }

  assertBranchAccess(actor, ds.currentBranchId);

  const newBranch = await prisma.branch.findUnique({
    where: { id: data.newBranchId },
  });
  if (!newBranch) {
    throw new ApiError(404, "Không tìm thấy ngành mới.", "NOT_FOUND");
  }

  // BR13: Chuyển ngành phải xác định ngành và đội mới
  const newTeam = await prisma.team.findUnique({
    where: { id: data.newTeamId },
  });
  if (!newTeam || newTeam.branchId !== newBranch.id) {
    throw new ApiError(
      400,
      "Đội mới không thuộc ngành mới đã chọn (BR13).",
      "INVALID_TEAM_BRANCH",
    );
  }

  if (ds.currentBranchId === newBranch.id) {
    throw new ApiError(
      400,
      "Đoàn sinh hiện đã thuộc ngành này. Vui lòng sử dụng chức năng chuyển đội.",
      "SAME_BRANCH",
    );
  }

  const transferDate = data.transferDate
    ? new Date(data.transferDate)
    : new Date();

  const result = await prisma.$transaction(async (tx) => {
    // BR14: End old history without deleting
    await tx.membershipHistory.updateMany({
      where: { doanSinhId: ds.id, isCurrent: true },
      data: { isCurrent: false, endDate: transferDate },
    });

    const newHistory = await tx.membershipHistory.create({
      data: {
        doanSinhId: ds.id,
        branchId: newBranch.id,
        teamId: newTeam.id,
        startDate: transferDate,
        transferType: TransferType.BRANCH_TRANSFER,
        reason: data.reason || "Chuyển ngành sinh hoạt",
        isCurrent: true,
        createdById: actor.id,
      },
      include: {
        branch: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
    });

    await tx.doanSinh.update({
      where: { id: ds.id },
      data: {
        currentBranchId: newBranch.id,
        currentTeamId: newTeam.id,
      },
    });

    // End active TEAM position assignments in the old branch/team
    await tx.positionAssignment.updateMany({
      where: {
        personId: ds.personId,
        scopeType: PositionScope.TEAM,
        status: AssignmentStatus.ACTIVE,
      },
      data: {
        status: AssignmentStatus.ENDED,
        endDate: transferDate,
        note: data.reason || "Kết thúc do chuyển ngành",
      },
    });

    // Sync linked User branchId & teamId
    await tx.user.updateMany({
      where: { personId: ds.personId },
      data: { branchId: newBranch.id, teamId: newTeam.id },
    });

    return newHistory;
  });

  await recordAuditLog({
    userId: actor.id,
    action: "TRANSFER_BRANCH",
    entityType: "DoanSinh",
    entityId: ds.id,
    details: {
      oldBranchId: ds.currentBranchId,
      newBranchId: newBranch.id,
      newTeamId: newTeam.id,
      reason: data.reason,
    },
  });

  return result;
}
