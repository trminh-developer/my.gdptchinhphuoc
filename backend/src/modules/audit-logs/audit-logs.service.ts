import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";

export interface AuditLogFilterOptions {
  limit?: number;
  date?: string;
  from?: string;
  to?: string;
  action?: string;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseBoundaryDate(value: string, boundary: "start" | "end", field: string): Date {
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix = boundary === "start" ? "T00:00:00.000+07:00" : "T23:59:59.999+07:00";
    const parsed = new Date(`${trimmed}${suffix}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `Tham số ngày "${field}" không hợp lệ.`, "VALIDATION_ERROR");
  }
  return parsed;
}

export function buildAuditLogWhere(options: AuditLogFilterOptions = {}) {
  const fromRaw = options.date?.trim() || options.from?.trim();
  const toRaw = options.date?.trim() || options.to?.trim();

  const createdAt: { gte?: Date; lte?: Date } = {};
  if (fromRaw) {
    createdAt.gte = parseBoundaryDate(fromRaw, "start", options.date ? "date" : "from");
  }
  if (toRaw) {
    createdAt.lte = parseBoundaryDate(toRaw, "end", options.date ? "date" : "to");
  }
  if (createdAt.gte && createdAt.lte && createdAt.gte > createdAt.lte) {
    throw new ApiError(
      400,
      "Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).",
      "VALIDATION_ERROR",
    );
  }

  const action = options.action?.trim();

  return {
    ...(createdAt.gte || createdAt.lte ? { createdAt } : {}),
    ...(action ? { action } : {}),
  };
}

export async function listAuditLogs(
  limitOrOptions: number | AuditLogFilterOptions = 50,
) {
  const options: AuditLogFilterOptions =
    typeof limitOrOptions === "number"
      ? { limit: limitOrOptions }
      : limitOrOptions;

  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const where = buildAuditLogWhere(options);

  return prisma.auditLog.findMany({
    where,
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
