import bcrypt from "bcryptjs";
import { AssignmentStatus, Gender, Prisma, UserRole } from "@prisma/client";
import {
  generateUniqueUsername,
  resolveUpdatedUsername,
} from "@/common/utils/username";

export interface PersonInput {
  fullName: string;
  phapDanh?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}

export const DEFAULT_MEMBER_PASSWORD = "123456";

export function normalizePersonData(data: PersonInput) {
  return {
    fullName: data.fullName.trim(),
    phapDanh: data.phapDanh?.trim() || null,
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
    gender: data.gender ?? Gender.OTHER,
    phone: data.phone?.trim() || null,
    email: data.email?.trim() || null,
    address: data.address?.trim() || null,
  };
}

export function buildPersonUpdateData(data: Partial<PersonInput>): Prisma.PersonUpdateInput {
  return {
    fullName: data.fullName?.trim(),
    phapDanh: data.phapDanh !== undefined ? data.phapDanh?.trim() || null : undefined,
    dateOfBirth:
      data.dateOfBirth !== undefined
        ? data.dateOfBirth
          ? new Date(data.dateOfBirth)
          : null
        : undefined,
    gender: data.gender,
    phone: data.phone !== undefined ? data.phone?.trim() || null : undefined,
    email: data.email !== undefined ? data.email?.trim() || null : undefined,
    address: data.address !== undefined ? data.address?.trim() || null : undefined,
  };
}

export async function prepareMemberAccountCredentials(fullName: string, code: string) {
  const [username, passwordHash] = await Promise.all([
    generateUniqueUsername(fullName, code),
    bcrypt.hash(DEFAULT_MEMBER_PASSWORD, 10),
  ]);
  return { username, passwordHash };
}

export async function syncLinkedMemberUser(
  tx: Prisma.TransactionClient,
  params: {
    personId: string;
    fallbackCode: string;
    nextFullName?: string;
    branchId?: string | null;
    teamId?: string | null;
    isActive?: boolean;
    preserveAdminActive?: boolean;
  },
) {
  const linkedUser = await tx.user.findUnique({
    where: { personId: params.personId },
    select: { id: true, role: true, username: true, fullName: true },
  });
  if (!linkedUser) return;

  const trimmedName = params.nextFullName?.trim();
  const nextUsername = await resolveUpdatedUsername({
    currentUsername: linkedUser.username,
    currentFullName: linkedUser.fullName,
    nextFullName: trimmedName,
    fallbackCode: params.fallbackCode,
    userId: linkedUser.id,
    db: tx,
  });

  const shouldUpdateActive =
    params.isActive !== undefined &&
    (!params.preserveAdminActive || linkedUser.role !== UserRole.ADMIN);

  await tx.user.update({
    where: { id: linkedUser.id },
    data: {
      ...(trimmedName ? { fullName: trimmedName } : {}),
      ...(nextUsername ? { username: nextUsername } : {}),
      ...(params.branchId !== undefined ? { branchId: params.branchId } : {}),
      ...(params.teamId !== undefined ? { teamId: params.teamId } : {}),
      ...(shouldUpdateActive ? { isActive: params.isActive } : {}),
    },
  });
}

export async function endActiveMemberPositions(
  tx: Prisma.TransactionClient,
  personId: string,
  note: string,
  endDate: Date = new Date(),
) {
  await tx.positionAssignment.updateMany({
    where: { personId, status: AssignmentStatus.ACTIVE },
    data: { status: AssignmentStatus.ENDED, endDate, note },
  });
}

export async function cleanupOrphanedPerson(
  tx: Prisma.TransactionClient,
  personId: string,
  linkedUserId?: string | null,
) {
  await tx.activity.updateMany({
    where: { picPersonId: personId },
    data: { picPersonId: null },
  });
  await tx.positionAssignment.deleteMany({
    where: { personId },
  });
  if (linkedUserId) {
    await tx.auditLog.updateMany({
      where: { userId: linkedUserId },
      data: { userId: null },
    });
    await tx.user.delete({ where: { id: linkedUserId } });
  }
  await tx.person.delete({ where: { id: personId } });
}
