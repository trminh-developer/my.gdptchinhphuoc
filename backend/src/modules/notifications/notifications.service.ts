import { ActivityScope, NotificationType, Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/common/filters/api-error";

const UNIT_LEVEL_ROLES: UserRole[] = [
  UserRole.ADMIN,
  UserRole.GIA_TRUONG,
  UserRole.BAN_THUONG_VU,
];

function formatActivityTime(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function formatActivityNotificationText(activity: ActivityNotificationTarget) {
  const scopeLabel =
    activity.scopeType === ActivityScope.UNIT
      ? "Toàn đơn vị"
      : activity.scopeType === ActivityScope.TEAM && activity.team?.name
        ? activity.team.name
        : activity.branch?.name ?? "Ngành/Đội";

  const timeText = formatActivityTime(activity.startTime);
  const locationText = activity.location ? ` tại ${activity.location}` : "";
  return {
    title: `Hoạt động mới: ${activity.title}`,
    message: `${scopeLabel} · ${timeText}${locationText}`,
  };
}

export interface ActivityNotificationTarget {
  id: string;
  title: string;
  scopeType: ActivityScope;
  branchId: string | null;
  teamId: string | null;
  picPersonId: string | null;
  startTime: Date;
  location: string | null;
  branch?: { name: string } | null;
  team?: { name: string } | null;
}

/**
 * Resolves active user IDs that should receive a notification for an activity
 * based on its scope (UNIT, BRANCH, TEAM) and PIC assignment.
 */
export function buildActivityRecipientWhere(
  activity: Pick<
    ActivityNotificationTarget,
    "scopeType" | "branchId" | "teamId" | "picPersonId"
  >,
  excludeUserId?: string,
): Prisma.UserWhereInput {
  const scopeFilters: Prisma.UserWhereInput[] = [];

  if (activity.scopeType === ActivityScope.UNIT) {
    return {
      isActive: true,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    };
  }

  scopeFilters.push({ role: { in: UNIT_LEVEL_ROLES } });

  if (activity.scopeType === ActivityScope.BRANCH && activity.branchId) {
    scopeFilters.push({ branchId: activity.branchId });
  } else if (activity.scopeType === ActivityScope.TEAM) {
    if (activity.teamId) {
      scopeFilters.push({ teamId: activity.teamId });
    }
    if (activity.branchId) {
      scopeFilters.push({ branchId: activity.branchId, teamId: null });
    }
  }

  if (activity.picPersonId) {
    scopeFilters.push({ personId: activity.picPersonId });
  }

  return {
    isActive: true,
    ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    OR: scopeFilters,
  };
}

/**
 * Creates in-app notifications for all target users when a new activity is created.
 */
export async function notifyUsersForNewActivity(
  activity: ActivityNotificationTarget,
  actorId?: string,
): Promise<number> {
  const where = buildActivityRecipientWhere(activity, actorId);
  const recipients = await prisma.user.findMany({
    where,
    select: { id: true },
  });

  if (recipients.length === 0) return 0;

  const { title, message } = formatActivityNotificationText(activity);

  const result = await prisma.notification.createMany({
    data: recipients.map((r) => ({
      userId: r.id,
      type: NotificationType.ACTIVITY_CREATED,
      title,
      message,
      link: "/activities",
      entityId: activity.id,
    })),
  });

  return result.count;
}

export async function listNotifications(
  userId: string,
  options?: { limit?: number; unreadOnly?: boolean },
) {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(options?.unreadOnly ? { isRead: false } : {}),
  };

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });

  if (!existing) {
    throw new ApiError(404, "Không tìm thấy thông báo.", "NOT_FOUND");
  }

  if (existing.isRead) {
    return existing;
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string) {
  const now = new Date();
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: now },
  });

  return { updatedCount: result.count };
}
