import { z } from "zod";
import {
  Gender,
  HuynhTruongStatus,
  DoanSinhStatus,
  PositionScope,
  ActivityScope,
  ActivityStatus,
  AttendanceStatus,
  UserRole,
} from "@prisma/client";

export const loginSchema = z
  .object({
    username: z.string().trim().optional(),
    email: z.string().trim().optional(),
    password: z.string().min(1, "Mật khẩu không được để trống"),
  })
  .refine((data) => Boolean(data.username || data.email), {
    message: "Tên đăng nhập hoặc email không được để trống",
    path: ["username"],
  })
  .transform((data) => ({
    identifier: (data.username || data.email || "").trim(),
    password: data.password,
  }));

export const createUserSchema = z.object({
  username: z.string().min(3, "Tên đăng nhập tối thiểu 3 ký tự"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
  fullName: z.string().min(1, "Họ tên không được để trống"),
  role: z.nativeEnum(UserRole),
  branchId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  personId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  fullName: z.string().min(1).optional(),
  password: z.string().min(6).optional(),
  role: z.nativeEnum(UserRole).optional(),
  branchId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const removeUserAvatarSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập nội dung / lý do xóa ảnh đại diện")
    .max(500, "Nội dung xóa tối đa 500 ký tự"),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(1, "Họ tên không được để trống").optional(),
  avatarUrl: z
    .string()
    .max(500_000, "Ảnh đại diện vượt quá dung lượng cho phép")
    .refine(
      (val) =>
        val === "" ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val) ||
        /^https?:\/\/.+/.test(val),
      "Định dạng ảnh đại diện không hợp lệ",
    )
    .nullable()
    .optional(),
  phapDanh: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.nativeEnum(Gender).optional(),
  phone: z.string().nullable().optional(),
  email: z
    .string()
    .email("Email không hợp lệ")
    .nullable()
    .optional()
    .or(z.literal("")),
  address: z.string().nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
  newPassword: z.string().min(6, "Mật khẩu mới tối thiểu 6 ký tự"),
});

export const personInputSchema = z.object({
  fullName: z.string().min(1, "Họ và tên không được để trống"),
  phapDanh: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.nativeEnum(Gender).default(Gender.OTHER),
  phone: z.string().nullable().optional(),
  email: z
    .string()
    .email("Email không hợp lệ")
    .nullable()
    .optional()
    .or(z.literal("")),
  address: z.string().nullable().optional(),
});

export const createHuynhTruongSchema = personInputSchema.extend({
  code: z.string().min(1, "Mã Huynh trưởng không được để trống"),
  branchId: z.string().nullable().optional(),
  status: z.nativeEnum(HuynhTruongStatus).default(HuynhTruongStatus.ACTIVE),
  joinDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const updateHuynhTruongSchema = createHuynhTruongSchema.partial();

export const createDoanSinhSchema = personInputSchema.extend({
  code: z.string().min(1, "Mã Đoàn sinh không được để trống"),
  currentBranchId: z.string().min(1, "Vui lòng chọn ngành sinh hoạt"),
  currentTeamId: z.string().nullable().optional(),
  joinDate: z.string().nullable().optional(),
  status: z.nativeEnum(DoanSinhStatus).default(DoanSinhStatus.ACTIVE),
  notes: z.string().nullable().optional(),
});

export const updateDoanSinhSchema = personInputSchema.partial().extend({
  status: z.nativeEnum(DoanSinhStatus).optional(),
  notes: z.string().nullable().optional(),
  statusChangeReason: z.string().optional(),
});

export const transferTeamSchema = z.object({
  doanSinhId: z.string().min(1),
  newTeamId: z.string().min(1, "Vui lòng chọn đội mới"),
  transferDate: z.string().optional(),
  reason: z.string().optional(),
});

export const transferBranchSchema = z.object({
  doanSinhId: z.string().min(1),
  newBranchId: z.string().min(1, "Vui lòng chọn ngành mới"),
  newTeamId: z.string().min(1, "Vui lòng chọn đội mới"),
  transferDate: z.string().optional(),
  reason: z.string().optional(),
});

export const assignPositionSchema = z.object({
  personId: z.string().min(1, "Vui lòng chọn nhân sự"),
  positionId: z.string().min(1, "Vui lòng chọn chức vụ"),
  scopeType: z.nativeEnum(PositionScope),
  organizationId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  startDate: z.string().min(1, "Vui lòng nhập ngày bắt đầu"),
  endDate: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  replaceExisting: z.boolean().optional(),
});

export const endPositionSchema = z.object({
  endDate: z.string().min(1, "Vui lòng nhập ngày kết thúc"),
  note: z.string().nullable().optional(),
});

export const createActivitySchema = z.object({
  code: z.string().min(1, "Mã hoạt động không được để trống"),
  title: z.string().min(1, "Tên hoạt động không được để trống"),
  description: z.string().nullable().optional(),
  scopeType: z.nativeEnum(ActivityScope),
  organizationId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  startTime: z.string().min(1, "Vui lòng nhập thời gian bắt đầu"),
  endTime: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  picPersonId: z.string().nullable().optional(),
  status: z.nativeEnum(ActivityStatus).default(ActivityStatus.PLANNED),
});

export const updateActivitySchema = createActivitySchema.partial();

export const markAttendanceItemSchema = z.object({
  doanSinhId: z.string().min(1),
  status: z.nativeEnum(AttendanceStatus),
  reason: z.string().nullable().optional(),
});

export const batchAttendanceSchema = z.object({
  activityId: z.string().min(1),
  records: z.array(markAttendanceItemSchema).min(1),
});

export const createAttendanceQrSchema = z.object({
  activityId: z.string().min(1, "Vui lòng chọn hoạt động"),
  branchId: z.string().nullable().optional(),
  ttlMinutes: z.number().int().min(1).max(15, "Mã QR tối đa 15 phút").optional(),
});

export const qrCheckInSchema = z.object({
  token: z.string().min(1, "Thiếu mã QR điểm danh"),
});

export const createBranchSchema = z.object({
  code: z.string().min(1, "Mã ngành không được để trống"),
  name: z.string().min(1, "Tên ngành không được để trống"),
  genderGroup: z.string().nullable().optional(),
  teamLeaderTitle: z.string().min(1, "Chức danh trưởng đội không được để trống"),
  teamDeputyTitle: z.string().min(1, "Chức danh phó đội không được để trống"),
  displayOrder: z.number().int().default(0),
});

export const updateBranchSchema = createBranchSchema.partial();

export const createTeamSchema = z.object({
  branchId: z.string().min(1, "Vui lòng chọn ngành"),
  code: z.string().min(1, "Mã đội không được để trống"),
  name: z.string().min(1, "Tên đội không được để trống"),
  displayOrder: z.number().int().default(0),
});

export const updateTeamSchema = createTeamSchema.partial();
