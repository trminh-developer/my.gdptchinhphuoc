import { PrismaClient, Gender, UserRole, HuynhTruongStatus, DoanSinhStatus, PositionScope, AssignmentStatus, TransferType, ActivityScope, ActivityStatus, AttendanceStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding GĐPT Chính Phước database...");

  // Clear existing data in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.attendanceHistory.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.positionAssignment.deleteMany();
  await prisma.membershipHistory.deleteMany();
  await prisma.user.deleteMany();
  await prisma.doanSinh.deleteMany();
  await prisma.huynhTruong.deleteMany();
  await prisma.person.deleteMany();
  await prisma.position.deleteMany();
  await prisma.team.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.organization.deleteMany();

  // 1. Organization
  const org = await prisma.organization.create({
    data: {
      code: "GDPT-CP",
      name: "Gia Đình Phật Tử Chính Phước",
      address: "Chùa Chính Phước, Đà Nẵng",
      foundedYear: 1995,
      description: "Đơn vị GĐPT Chính Phước - Hệ thống quản lý 5 ngành, 20 đội",
    },
  });

  // 2. 5 Branches & 20 Teams (BR01, BR02)
  const branchDefs = [
    { code: "TNU", name: "Thanh Nữ", genderGroup: "FEMALE", teamLeaderTitle: "Chúng trưởng", teamDeputyTitle: "Chúng phó", prefix: "Chúng", order: 1 },
    { code: "THNU", name: "Thiếu Nữ", genderGroup: "FEMALE", teamLeaderTitle: "Chúng trưởng", teamDeputyTitle: "Chúng phó", prefix: "Chúng", order: 2 },
    { code: "THNAM", name: "Thiếu Nam", genderGroup: "MALE", teamLeaderTitle: "Đội trưởng", teamDeputyTitle: "Đội phó", prefix: "Đội", order: 3 },
    { code: "OVNAM", name: "Oanh Vũ Nam", genderGroup: "MALE", teamLeaderTitle: "Đầu đàn", teamDeputyTitle: "Tứ đàn", prefix: "Đàn", order: 4 },
    { code: "OVNU", name: "Oanh Vũ Nữ", genderGroup: "FEMALE", teamLeaderTitle: "Đầu đàn", teamDeputyTitle: "Tứ đàn", prefix: "Đàn", order: 5 },
  ];

  const branches: Record<string, { id: string; code: string; name: string; teams: { id: string; code: string; name: string }[] }> = {};

  for (const b of branchDefs) {
    const branch = await prisma.branch.create({
      data: {
        organizationId: org.id,
        code: b.code,
        name: b.name,
        genderGroup: b.genderGroup,
        teamLeaderTitle: b.teamLeaderTitle,
        teamDeputyTitle: b.teamDeputyTitle,
        displayOrder: b.order,
      },
    });
    const teams: { id: string; code: string; name: string }[] = [];
    for (let i = 1; i <= 4; i++) {
      const team = await prisma.team.create({
        data: {
          branchId: branch.id,
          code: `${b.code}-D${i}`,
          name: `${b.prefix} ${i}`,
          displayOrder: i,
        },
      });
      teams.push(team);
    }
    branches[b.code] = { id: branch.id, code: b.code, name: b.name, teams };
  }

  // 3. Positions
  const unitPositions = [
    { code: "GIA_TRUONG", name: "Gia Trưởng", scopeType: PositionScope.UNIT, isExclusive: true, isPrimary: true, targetType: "HUYNH_TRUONG" },
    { code: "LIEN_DOAN_TRUONG", name: "Liên Đoàn Trưởng", scopeType: PositionScope.UNIT, isExclusive: true, isPrimary: true, targetType: "HUYNH_TRUONG" },
    { code: "LIEN_DOAN_PHO", name: "Liên Đoàn Phó", scopeType: PositionScope.UNIT, isExclusive: false, isPrimary: false, targetType: "HUYNH_TRUONG" },
    { code: "THU_KY", name: "Thư ký", scopeType: PositionScope.UNIT, isExclusive: false, isPrimary: false, targetType: "HUYNH_TRUONG" },
    { code: "THU_QUY", name: "Thủ quỹ", scopeType: PositionScope.UNIT, isExclusive: false, isPrimary: false, targetType: "HUYNH_TRUONG" },
    { code: "DOAN_TRUONG", name: "Đoàn trưởng", scopeType: PositionScope.BRANCH, isExclusive: true, isPrimary: true, targetType: "HUYNH_TRUONG" },
    { code: "DOAN_PHO", name: "Đoàn phó", scopeType: PositionScope.BRANCH, isExclusive: false, isPrimary: false, targetType: "HUYNH_TRUONG" },
  ];

  const posMap: Record<string, string> = {};
  for (const p of unitPositions) {
    const created = await prisma.position.create({ data: p });
    posMap[p.code] = created.id;
  }

  // Team positions per branch (BR05, BR08)
  for (const b of branchDefs) {
    const branchId = branches[b.code].id;
    const leaderPos = await prisma.position.create({
      data: {
        code: `TEAM_LEADER_${b.code}`,
        name: b.teamLeaderTitle,
        scopeType: PositionScope.TEAM,
        isExclusive: true,
        isPrimary: true,
        branchId,
        targetType: "DOAN_SINH",
      },
    });
    const deputyPos = await prisma.position.create({
      data: {
        code: `TEAM_DEPUTY_${b.code}`,
        name: b.teamDeputyTitle,
        scopeType: PositionScope.TEAM,
        isExclusive: true,
        isPrimary: false,
        branchId,
        targetType: "DOAN_SINH",
      },
    });
    posMap[`TEAM_LEADER_${b.code}`] = leaderPos.id;
    posMap[`TEAM_DEPUTY_${b.code}`] = deputyPos.id;
  }

  // 4. Sample Huynh Trưởng
  const htSeeds = [
    { code: "HT001", fullName: "Nguyễn Văn An", phapDanh: "Quảng Tâm", gender: Gender.MALE, phone: "0905111001", email: "quangtam@gdpt.vn", branchCode: null, posCode: "GIA_TRUONG" },
    { code: "HT002", fullName: "Trần Minh Đức", phapDanh: "Nguyên Hạnh", gender: Gender.MALE, phone: "0905111002", email: "nguyenhanh@gdpt.vn", branchCode: null, posCode: "LIEN_DOAN_TRUONG" },
    { code: "HT003", fullName: "Lê Thị Hương", phapDanh: "Diệu Hoa", gender: Gender.FEMALE, phone: "0905111003", email: "dieuhoa@gdpt.vn", branchCode: null, posCode: "THU_KY" },
    { code: "HT004", fullName: "Phạm Quốc Bảo", phapDanh: "Minh Trí", gender: Gender.MALE, phone: "0905111004", email: "minhtri@gdpt.vn", branchCode: "THNAM", posCode: "DOAN_TRUONG" },
    { code: "HT005", fullName: "Võ Hoàng Nam", phapDanh: "Thiện Nhân", gender: Gender.MALE, phone: "0905111005", email: "thiennhan@gdpt.vn", branchCode: "THNAM", posCode: "DOAN_PHO" },
    { code: "HT006", fullName: "Ngô Thị Lan", phapDanh: "Tâm An", gender: Gender.FEMALE, phone: "0905111006", email: "taman@gdpt.vn", branchCode: "THNU", posCode: "DOAN_TRUONG" },
    { code: "HT007", fullName: "Đặng Thị Mai", phapDanh: "Nhuận Liên", gender: Gender.FEMALE, phone: "0905111007", email: "nhuanlien@gdpt.vn", branchCode: "TNU", posCode: "DOAN_TRUONG" },
    { code: "HT008", fullName: "Huỳnh Văn Hùng", phapDanh: "Chánh Tín", gender: Gender.MALE, phone: "0905111008", email: "chanhtin@gdpt.vn", branchCode: "OVNAM", posCode: "DOAN_TRUONG" },
    // OVNU Đoàn trưởng left vacant intentionally to demonstrate vacant position tracking!
  ];

  const htPersons: Record<string, { personId: string; htId: string }> = {};
  for (const ht of htSeeds) {
    const person = await prisma.person.create({
      data: {
        fullName: ht.fullName,
        phapDanh: ht.phapDanh,
        gender: ht.gender,
        phone: ht.phone,
        email: ht.email,
        address: "Đà Nẵng",
        dateOfBirth: new Date("1992-05-15"),
      },
    });
    const createdHt = await prisma.huynhTruong.create({
      data: {
        code: ht.code,
        personId: person.id,
        branchId: ht.branchCode ? branches[ht.branchCode].id : null,
        status: HuynhTruongStatus.ACTIVE,
        joinDate: new Date("2015-01-10"),
      },
    });
    htPersons[ht.code] = { personId: person.id, htId: createdHt.id };

    const isUnitPos = ["GIA_TRUONG", "LIEN_DOAN_TRUONG", "THU_KY"].includes(ht.posCode);
    await prisma.positionAssignment.create({
      data: {
        personId: person.id,
        positionId: posMap[ht.posCode],
        scopeType: isUnitPos ? PositionScope.UNIT : PositionScope.BRANCH,
        organizationId: isUnitPos ? org.id : null,
        branchId: ht.branchCode ? branches[ht.branchCode].id : null,
        startDate: new Date("2024-01-01"),
        status: AssignmentStatus.ACTIVE,
        note: "Bổ nhiệm nhiệm kỳ 2024 - 2026",
      },
    });
  }

  // 5. Sample Đoàn Sinh across 5 branches
  const dsSeeds = [
    { code: "DS001", fullName: "Nguyễn Minh Khang", phapDanh: "Thiện Khang", gender: Gender.MALE, branch: "THNAM", teamIdx: 0, leader: true },
    { code: "DS002", fullName: "Trần Gia Huy", phapDanh: null, gender: Gender.MALE, branch: "THNAM", teamIdx: 0, deputy: true },
    { code: "DS003", fullName: "Lê Hoàng Long", phapDanh: "Quảng Long", gender: Gender.MALE, branch: "THNAM", teamIdx: 1 },
    { code: "DS004", fullName: "Phạm Tuấn Kiệt", phapDanh: null, gender: Gender.MALE, branch: "THNAM", teamIdx: 2 },
    { code: "DS005", fullName: "Nguyễn Ngọc Anh", phapDanh: "Diệu Anh", gender: Gender.FEMALE, branch: "THNU", teamIdx: 0, leader: true },
    { code: "DS006", fullName: "Trần Thảo Vy", phapDanh: null, gender: Gender.FEMALE, branch: "THNU", teamIdx: 0 },
    { code: "DS007", fullName: "Võ Khánh Linh", phapDanh: "Tâm Linh", gender: Gender.FEMALE, branch: "THNU", teamIdx: 1 },
    { code: "DS008", fullName: "Lê Thanh Thảo", phapDanh: "Nhuận Thảo", gender: Gender.FEMALE, branch: "TNU", teamIdx: 0, leader: true },
    { code: "DS009", fullName: "Đặng Minh Thư", phapDanh: null, gender: Gender.FEMALE, branch: "TNU", teamIdx: 1 },
    { code: "DS010", fullName: "Huỳnh Gia Bảo", phapDanh: null, gender: Gender.MALE, branch: "OVNAM", teamIdx: 0, leader: true },
    { code: "DS011", fullName: "Ngô Đức Thịnh", phapDanh: null, gender: Gender.MALE, branch: "OVNAM", teamIdx: 1 },
    { code: "DS012", fullName: "Bùi Bảo Ngọc", phapDanh: null, gender: Gender.FEMALE, branch: "OVNU", teamIdx: 0, leader: true },
    { code: "DS013", fullName: "Phan Quỳnh Chi", phapDanh: null, gender: Gender.FEMALE, branch: "OVNU", teamIdx: 2 },
  ];

  const dsMap: Record<string, { id: string; personId: string }> = {};
  for (const ds of dsSeeds) {
    const branchObj = branches[ds.branch];
    const teamObj = branchObj.teams[ds.teamIdx];
    const person = await prisma.person.create({
      data: {
        fullName: ds.fullName,
        phapDanh: ds.phapDanh,
        gender: ds.gender,
        dateOfBirth: new Date("2012-08-20"),
        address: "Đà Nẵng",
      },
    });
    const createdDs = await prisma.doanSinh.create({
      data: {
        code: ds.code,
        personId: person.id,
        currentBranchId: branchObj.id,
        currentTeamId: teamObj.id,
        joinDate: new Date("2023-09-01"),
        status: DoanSinhStatus.ACTIVE,
      },
    });
    dsMap[ds.code] = { id: createdDs.id, personId: person.id };

    await prisma.membershipHistory.create({
      data: {
        doanSinhId: createdDs.id,
        branchId: branchObj.id,
        teamId: teamObj.id,
        startDate: new Date("2023-09-01"),
        transferType: TransferType.INITIAL,
        reason: "Tiếp nhận Đoàn sinh mới",
        isCurrent: true,
      },
    });

    if (ds.leader) {
      await prisma.positionAssignment.create({
        data: {
          personId: person.id,
          positionId: posMap[`TEAM_LEADER_${ds.branch}`],
          scopeType: PositionScope.TEAM,
          branchId: branchObj.id,
          teamId: teamObj.id,
          startDate: new Date("2024-09-01"),
          status: AssignmentStatus.ACTIVE,
        },
      });
    }
    if (ds.deputy) {
      await prisma.positionAssignment.create({
        data: {
          personId: person.id,
          positionId: posMap[`TEAM_DEPUTY_${ds.branch}`],
          scopeType: PositionScope.TEAM,
          branchId: branchObj.id,
          teamId: teamObj.id,
          startDate: new Date("2024-09-01"),
          status: AssignmentStatus.ACTIVE,
        },
      });
    }
  }

  // 6. Users (RBAC)
  const adminHash = await bcrypt.hash("admin123", 10);
  const btvHash = await bcrypt.hash("btv123", 10);
  const defaultHash = await bcrypt.hash("123456", 10);

  await prisma.user.createMany({
    data: [
      {
        username: "admin",
        passwordHash: adminHash,
        fullName: "Quản trị viên Hệ thống",
        role: UserRole.ADMIN,
      },
      {
        username: "btv",
        passwordHash: btvHash,
        fullName: "Trần Minh Đức (Liên Đoàn Trưởng)",
        role: UserRole.BAN_THUONG_VU,
        personId: htPersons["HT002"].personId,
      },
      {
        username: "doantruong_thnam",
        passwordHash: defaultHash,
        fullName: "Phạm Quốc Bảo (Đoàn trưởng Thiếu Nam)",
        role: UserRole.DOAN_TRUONG,
        branchId: branches["THNAM"].id,
        personId: htPersons["HT004"].personId,
      },
      {
        username: "doanpho_thnam",
        passwordHash: defaultHash,
        fullName: "Võ Hoàng Nam (Đoàn phó Thiếu Nam)",
        role: UserRole.DOAN_PHO,
        branchId: branches["THNAM"].id,
        personId: htPersons["HT005"].personId,
      },
      {
        username: "doitruong_1",
        passwordHash: defaultHash,
        fullName: "Nguyễn Minh Khang (Đội trưởng Đội 1)",
        role: UserRole.PHU_TRACH_DOI,
        branchId: branches["THNAM"].id,
        teamId: branches["THNAM"].teams[0].id,
        personId: dsMap["DS001"].personId,
      },
      {
        username: "doansinh_1",
        passwordHash: defaultHash,
        fullName: "Trần Gia Huy",
        role: UserRole.DOAN_SINH,
        branchId: branches["THNAM"].id,
        teamId: branches["THNAM"].teams[0].id,
        personId: dsMap["DS002"].personId,
      },
    ],
  });

  // 7. Sample Activities & Attendance
  const act1 = await prisma.activity.create({
    data: {
      code: "HD-2026-01",
      title: "Sinh hoạt Chủ nhật Tuần 1",
      description: "Sinh hoạt thường kỳ toàn đơn vị, ôn tập Phật pháp và kỹ năng nút dây.",
      scopeType: ActivityScope.UNIT,
      organizationId: org.id,
      startTime: new Date("2026-12-06T07:30:00Z"),
      endTime: new Date("2026-12-06T10:30:00Z"),
      location: "Sân Chùa Chính Phước",
      picPersonId: htPersons["HT002"].personId,
      status: ActivityStatus.COMPLETED,
    },
  });

  const act2 = await prisma.activity.create({
    data: {
      code: "HD-2026-02",
      title: "Sinh hoạt Ngành Thiếu Nam",
      description: "Thực hành Morse, Semaphore và chuẩn bị trại.",
      scopeType: ActivityScope.BRANCH,
      branchId: branches["THNAM"].id,
      startTime: new Date("2026-12-13T07:30:00Z"),
      endTime: new Date("2026-12-13T10:30:00Z"),
      location: "Khuôn viên Ngành Thiếu Nam",
      picPersonId: htPersons["HT004"].personId,
      status: ActivityStatus.PLANNED,
    },
  });

  // Attendance for act1
  for (const code of ["DS001", "DS002", "DS003", "DS005", "DS008", "DS010", "DS012"]) {
    const status = code === "DS003" ? AttendanceStatus.LATE : code === "DS005" ? AttendanceStatus.EXCUSED_ABSENT : AttendanceStatus.PRESENT;
    await prisma.attendance.create({
      data: {
        activityId: act1.id,
        doanSinhId: dsMap[code].id,
        status,
        reason: status === AttendanceStatus.EXCUSED_ABSENT ? "Bận học thêm" : null,
      },
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
