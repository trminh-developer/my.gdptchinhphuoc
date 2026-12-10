import { prisma } from "@/lib/prisma";

export async function listAuditLogs(limit = 50) {
  return prisma.auditLog.findMany({
    take: limit,
    include: {
      user: {
        select: {
          id: true,
          username: true,
          fullName: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}
