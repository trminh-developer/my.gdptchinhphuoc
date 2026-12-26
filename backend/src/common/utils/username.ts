import { prisma } from "@/lib/prisma";

type UserFindClient = { user: { findMany: typeof prisma.user.findMany } };

function normalizeVietnameseWords(fullName: string): string[] {
  const normalized = fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim();
  return normalized.split(/\s+/).filter(Boolean);
}

async function fetchTakenUsernames(
  base: string,
  excludeUserId: string | undefined,
  client: UserFindClient,
): Promise<Set<string>> {
  const existing = await client.user.findMany({
    where: {
      username: { startsWith: base },
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
    select: { username: true },
  });
  return new Set(existing.map((u) => u.username.toLowerCase()));
}

function pickAvailableUsername(base: string, taken: Set<string>): string {
  if (!taken.has(base)) {
    return base;
  }
  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${suffix}`;
}

/**
 * Build a base username from a Vietnamese full name:
 * first name + initials of surname and middle names (e.g. "Trần Đức Minh" -> "minhtd").
 */
export function buildBaseUsername(fullName: string, fallbackCode?: string): string {
  const parts = normalizeVietnameseWords(fullName);
  if (parts.length === 0) {
    return (fallbackCode || "user").trim().toLowerCase();
  }

  const firstName = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((part) => part[0])
    .join("");

  return `${firstName}${initials}`;
}

/**
 * Generate a unique username in the database, appending a numeric suffix (2, 3, ...) on collision.
 */
export async function generateUniqueUsername(
  fullName: string,
  fallbackCode?: string,
  options?: {
    excludeUserId?: string;
    db?: UserFindClient;
  },
): Promise<string> {
  const base = buildBaseUsername(fullName, fallbackCode);
  const taken = await fetchTakenUsernames(
    base,
    options?.excludeUserId,
    options?.db ?? prisma,
  );
  return pickAvailableUsername(base, taken);
}

/**
 * Resolve a new unique username when a user's full name changes or their
 * existing username does not match their current full name.
 * Returns undefined if already synced or the account is the reserved "admin" user.
 */
export async function resolveUpdatedUsername(params: {
  currentUsername: string;
  currentFullName: string;
  nextFullName?: string;
  fallbackCode?: string;
  userId: string;
  db?: UserFindClient;
}): Promise<string | undefined> {
  const trimmedName = params.nextFullName?.trim();
  if (!trimmedName || params.currentUsername === "admin") {
    return undefined;
  }

  const expectedBase = buildBaseUsername(trimmedName, params.fallbackCode);
  const isAlreadySynced = new RegExp(`^${expectedBase}\\d*$`).test(
    params.currentUsername.toLowerCase(),
  );
  if (trimmedName === params.currentFullName && isAlreadySynced) {
    return undefined;
  }

  return generateUniqueUsername(trimmedName, params.fallbackCode, {
    excludeUserId: params.userId,
    db: params.db,
  });
}
