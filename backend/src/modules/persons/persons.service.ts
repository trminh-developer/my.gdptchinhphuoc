import { Gender } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface PersonInput {
  fullName: string;
  phapDanh?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}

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

export async function searchPersons(query?: string) {
  return prisma.person.findMany({
    where: query
      ? {
          OR: [
            { fullName: { contains: query } },
            { phapDanh: { contains: query } },
          ],
        }
      : undefined,
    include: {
      huynhTruong: {
        select: { id: true, code: true, status: true, branchId: true },
      },
      doanSinh: {
        select: {
          id: true,
          code: true,
          status: true,
          currentBranchId: true,
          currentTeamId: true,
        },
      },
    },
    take: 50,
    orderBy: { fullName: "asc" },
  });
}
