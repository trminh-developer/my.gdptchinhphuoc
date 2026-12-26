import {
  AssignmentStatus,
  PositionScope,
  TransferType,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";
import {
  AuthUser,
  assertBranchAccess,
  isUnitLevel,
} from "@/common/guards/auth-guard";
import { recordAuditLog } from "@/common/decorators/audit";

async function loadDoanSinhForTransfer(doanSinhId: string, actor: AuthUser) {
  const ds = await prisma.doanSinh.findUnique({
    where: { id: doanSinhId },
    include: { person: true },
  });
  if (!ds) {
    throw new ApiError(404, "Không tìm thấy Đoàn sinh.", "NOT_FOUND");
  }
  assertBranchAccess(actor, ds.currentBranchId);
  return ds;
}

async function executeMembershipTransfer(params: {
  doanSinhId: string;
  personId: string;
  targetBranchId: string;
  targetTeamId: string;
  transferType: TransferType;
  transferDate: Date;
  reason: string;
  positionEndNote: string;
  auditAction: "TRANSFER_TEAM" | "TRANSFER_BRANCH";
  auditDetails: Record<string, unknown>;
  actorId: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    // BR14: Preserve history by closing the current record instead of deleting
    await tx.membershipHistory.updateMany({
      where: { doanSinhId: params.doanSinhId, isCurrent: true },
      data: { isCurrent: false, endDate: params.transferDate },
    });

    const newHistory = await tx.membershipHistory.create({
      data: {
        doanSinhId: params.doanSinhId,
        branchId: params.targetBranchId,
        teamId: params.targetTeamId,
        startDate: params.transferDate,
        transferType: params.transferType,
        reason: params.reason,
        isCurrent: true,
        createdById: params.actorId,
      },
      include: {
        branch: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
    });

    await tx.doanSinh.update({
      where: { id: params.doanSinhId },
      data: {
        currentBranchId: params.targetBranchId,
        currentTeamId: params.targetTeamId,
      },
    });

    await tx.positionAssignment.updateMany({
      where: {
        personId: params.personId,
        scopeType: PositionScope.TEAM,
        status: AssignmentStatus.ACTIVE,
      },
      data: {
        status: AssignmentStatus.ENDED,
        endDate: params.transferDate,
        note: params.positionEndNote,
      },
    });

    await tx.user.updateMany({
      where: { personId: params.personId },
      data: { branchId: params.targetBranchId, teamId: params.targetTeamId },
    });

    return newHistory;
  });

  await recordAuditLog({
    userId: params.actorId,
    action: params.auditAction,
    entityType: "DoanSinh",
    entityId: params.doanSinhId,
    details: params.auditDetails,
  });

  return result;
}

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
  const ds = await loadDoanSinhForTransfer(data.doanSinhId, actor);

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

  const transferDate = data.transferDate ? new Date(data.transferDate) : new Date();
  return executeMembershipTransfer({
    doanSinhId: ds.id,
    personId: ds.personId,
    targetBranchId: ds.currentBranchId,
    targetTeamId: newTeam.id,
    transferType: TransferType.TEAM_TRANSFER,
    transferDate,
    reason: data.reason || "Điều chuyển đội trong ngành",
    positionEndNote: data.reason || "Kết thúc do chuyển đội",
    auditAction: "TRANSFER_TEAM",
    auditDetails: {
      oldTeamId: ds.currentTeamId,
      newTeamId: newTeam.id,
      reason: data.reason,
    },
    actorId: actor.id,
  });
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

  const ds = await loadDoanSinhForTransfer(data.doanSinhId, actor);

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

  const transferDate = data.transferDate ? new Date(data.transferDate) : new Date();
  return executeMembershipTransfer({
    doanSinhId: ds.id,
    personId: ds.personId,
    targetBranchId: newBranch.id,
    targetTeamId: newTeam.id,
    transferType: TransferType.BRANCH_TRANSFER,
    transferDate,
    reason: data.reason || "Chuyển ngành sinh hoạt",
    positionEndNote: data.reason || "Kết thúc do chuyển ngành",
    auditAction: "TRANSFER_BRANCH",
    auditDetails: {
      oldBranchId: ds.currentBranchId,
      newBranchId: newBranch.id,
      newTeamId: newTeam.id,
      reason: data.reason,
    },
    actorId: actor.id,
  });
}
