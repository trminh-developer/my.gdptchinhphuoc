import { prisma } from "@/lib/prisma";

/**
 * Build a base username from a Vietnamese full name:
 * first name + initials of surname and middle names (e.g. "Trần Đức Minh" -> "minhtd").
 */
export function buildBaseUsername(fullName: string, fallbackCode?: string): string {
  const normalized = fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim();

  const parts = normalized.split(/\s+/).filter(Boolean);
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
): Promise<string> {
  const base = buildBaseUsername(fullName, fallbackCode);
  const existing = await prisma.user.findMany({
    where: { username: { startsWith: base } },
    select: { username: true },
  });

  const taken = new Set(existing.map((u) => u.username.toLowerCase()));
  if (!taken.has(base)) {
    return base;
  }

  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${suffix}`;
}
