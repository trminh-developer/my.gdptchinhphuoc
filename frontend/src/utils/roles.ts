export const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Quản trị viên",
  GIA_TRUONG: "Gia Trưởng",
  BAN_THUONG_VU: "Ban Thường vụ",
  DOAN_TRUONG: "Đoàn trưởng",
  DOAN_PHO: "Đoàn phó",
  PHU_TRACH_DOI: "Phụ trách đội",
  DOAN_SINH: "Đoàn sinh",
};

export function getRoleLabel(role?: string | null): string {
  if (!role) return ROLE_LABEL.ADMIN;
  return ROLE_LABEL[role] || role;
}

const DOAN_SINH_PATHS = new Set([
  "/doan-sinh",
  "/transfers",
  "/activities",
  "/attendance",
  "/profile",
]);

const HUYNH_TRUONG_ROLES = new Set([
  "GIA_TRUONG",
  "BAN_THUONG_VU",
  "DOAN_TRUONG",
  "DOAN_PHO",
  "PHU_TRACH_DOI",
]);

const HUYNH_TRUONG_PATHS = new Set([
  "/organization",
  "/branches",
  "/teams",
  "/huynh-truong",
  "/doan-sinh",
  "/transfers",
  "/activities",
  "/attendance",
  "/profile",
]);

export function canAccessRoute(role?: string | null, pathname?: string): boolean {
  if (!role || !pathname) return false;
  if (role === "ADMIN") return true;
  if (role === "DOAN_SINH") return DOAN_SINH_PATHS.has(pathname);
  if (HUYNH_TRUONG_ROLES.has(role)) return HUYNH_TRUONG_PATHS.has(pathname);
  return false;
}

export function getDefaultRoute(role?: string | null): string {
  if (role === "DOAN_SINH") return "/doan-sinh";
  if (role && HUYNH_TRUONG_ROLES.has(role)) return "/organization";
  return "/";
}
