export const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    "gdpt-chinh-phuoc-secret-key-2026-change-in-production",
);

export const JWT_EXPIRES_IN = "7d";

export const BRANCH_DEFINITIONS = [
  {
    code: "TNU",
    name: "Thanh Nữ",
    genderGroup: "FEMALE",
    teamLeaderTitle: "Chúng trưởng",
    teamDeputyTitle: "Chúng phó",
    teamPrefix: "Chúng",
    displayOrder: 1,
  },
  {
    code: "THNU",
    name: "Thiếu Nữ",
    genderGroup: "FEMALE",
    teamLeaderTitle: "Chúng trưởng",
    teamDeputyTitle: "Chúng phó",
    teamPrefix: "Chúng",
    displayOrder: 2,
  },
  {
    code: "THNAM",
    name: "Thiếu Nam",
    genderGroup: "MALE",
    teamLeaderTitle: "Đội trưởng",
    teamDeputyTitle: "Đội phó",
    teamPrefix: "Đội",
    displayOrder: 3,
  },
  {
    code: "OVNAM",
    name: "Nam Oanh Vũ",
    genderGroup: "MALE",
    teamLeaderTitle: "Đầu đàn",
    teamDeputyTitle: "Tứ đàn",
    teamPrefix: "Đàn",
    displayOrder: 4,
  },
  {
    code: "OVNU",
    name: "Nữ Oanh Vũ",
    genderGroup: "FEMALE",
    teamLeaderTitle: "Đầu đàn",
    teamDeputyTitle: "Tứ đàn",
    teamPrefix: "Đàn",
    displayOrder: 5,
  },
] as const;
