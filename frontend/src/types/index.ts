export type BranchName =
  | 'Thanh Nữ'
  | 'Thiếu Nữ'
  | 'Thiếu Nam'
  | 'Oanh Vũ Nam'
  | 'Oanh Vũ Nữ';

export interface Branch {
  id: string;
  name: BranchName;
  doanTruong?: string;
  doanPho: string[];
  teamCount: number;
  memberCount: number;
  vacantPositions: number;
  primaryTeamRole: string;
  deputyTeamRole: string;
}

export interface Team {
  id: string;
  name: string;
  branchId: string;
  branchName: BranchName;
  leaderRole: string;
  leaderName?: string;
  deputyRole: string;
  deputyName?: string;
  memberCount: number;
}

export interface HuynhTruong {
  id: string;
  code: string;
  fullName: string;
  phapDanh?: string;
  dob: string;
  gender: 'Nam' | 'Nữ';
  phone: string;
  email: string;
  address: string;
  branch: BranchName | 'Ban Thường Vụ';
  position: string;
  status: 'Đang hoạt động' | 'Tạm ngừng' | 'Ngừng công tác';
}

export interface DoanSinh {
  id: string;
  code: string;
  fullName: string;
  dob: string;
  gender: 'Nam' | 'Nữ';
  phone?: string;
  email?: string;
  address: string;
  joinDate: string;
  branch: BranchName;
  team: string;
  position?: string;
  status: 'Đang sinh hoạt' | 'Tạm ngừng' | 'Chuyển đi' | 'Đã rời đoàn';
  attendanceRate: number;
}

export interface Activity {
  id: string;
  code: string;
  name: string;
  content: string;
  scope: 'Toàn đơn vị' | BranchName | string;
  date: string;
  time: string;
  location: string;
  pic: string;
  status: 'Dự kiến' | 'Đang diễn ra' | 'Hoàn thành' | 'Hủy';
}

export type AttendanceStatus =
  | 'Có mặt'
  | 'Vắng có phép'
  | 'Vắng không phép'
  | 'Đi trễ'
  | 'Chưa điểm danh';

export interface AttendanceRecord {
  id: string;
  doanSinhCode: string;
  doanSinhName: string;
  branch: BranchName;
  team: string;
  status: AttendanceStatus;
  reason?: string;
}

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  phapDanh?: string;
  role: 'Quản trị viên' | 'Ban Thường vụ' | 'Đoàn trưởng' | 'Đoàn phó' | 'Phụ trách đội';
  scope: string;
  status: 'Hoạt động' | 'Đã khóa';
  lastLogin: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  module: string;
  detail: string;
}
