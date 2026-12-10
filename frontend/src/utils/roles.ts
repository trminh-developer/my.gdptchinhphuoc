export const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Quản trị viên",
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
