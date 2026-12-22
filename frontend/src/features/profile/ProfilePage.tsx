import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  Camera,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api, updateStoredUser } from "../../services/api";
import { getRoleLabel } from "../../utils/roles";

interface ProfileResponse {
  id: string;
  username: string;
  fullName: string;
  avatarUrl?: string | null;
  role: string;
  branchId: string | null;
  teamId: string | null;
  personId: string | null;
  isActive: boolean;
  createdAt: string;
  branch?: { id: string; code: string; name: string } | null;
  team?: { id: string; code: string; name: string } | null;
  person?: {
    id: string;
    fullName: string;
    phapDanh?: string | null;
    dateOfBirth?: string | null;
    gender: "MALE" | "FEMALE" | "OTHER";
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    huynhTruong?: { id: string; code: string; status: string } | null;
    doanSinh?: { id: string; code: string; status: string } | null;
    positionAssignments?: Array<{
      id: string;
      scopeType: string;
      startDate: string;
      position: { id: string; code: string; name: string };
      branch?: { id: string; name: string } | null;
      team?: { id: string; name: string } | null;
    }>;
  } | null;
}

export function ProfilePage() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phapDanh, setPhapDanh] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("OTHER");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const applyProfileState = (data: ProfileResponse) => {
    setProfile(data);
    setFullName(data.fullName || "");
    setPhapDanh(data.person?.phapDanh || "");
    setDateOfBirth(
      data.person?.dateOfBirth ? data.person.dateOfBirth.slice(0, 10) : "",
    );
    setGender(data.person?.gender || "OTHER");
    setPhone(data.person?.phone || "");
    setEmail(data.person?.email || "");
    setAddress(data.person?.address || "");
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .me()
      .then((data: ProfileResponse) => {
        if (!active) return;
        applyProfileState(data);
        updateStoredUser({ fullName: data.fullName, avatarUrl: data.avatarUrl ?? null });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Không thể tải hồ sơ cá nhân.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resizeImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Tệp không phải là ảnh hợp lệ."));
        img.onload = () => {
          const targetSize = 256;
          const canvas = document.createElement("canvas");
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh."));
            return;
          }
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAvatarMsg(null);
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/.test(file.type)) {
      setAvatarMsg({
        type: "error",
        text: "Chỉ hỗ trợ định dạng PNG, JPG, WEBP hoặc GIF.",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg({
        type: "error",
        text: "Kích thước ảnh tối đa 5 MB.",
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const updated: ProfileResponse = await api.updateProfile({
        avatarUrl: dataUrl,
      });
      applyProfileState(updated);
      updateStoredUser({ avatarUrl: updated.avatarUrl ?? null });
      setAvatarMsg({
        type: "success",
        text: "Cập nhật ảnh đại diện thành công.",
      });
    } catch (err) {
      setAvatarMsg({
        type: "error",
        text:
          err instanceof Error ? err.message : "Không thể tải lên ảnh đại diện.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarMsg(null);
    setUploadingAvatar(true);
    try {
      const updated: ProfileResponse = await api.updateProfile({
        avatarUrl: null,
      });
      applyProfileState(updated);
      updateStoredUser({ avatarUrl: null });
      setAvatarMsg({
        type: "success",
        text: "Đã xóa ảnh đại diện.",
      });
    } catch (err) {
      setAvatarMsg({
        type: "error",
        text:
          err instanceof Error ? err.message : "Không thể xóa ảnh đại diện.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!fullName.trim()) {
      setProfileMsg({ type: "error", text: "Họ và tên không được để trống." });
      return;
    }

    setSavingProfile(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
      };
      if (profile?.person) {
        payload.phapDanh = phapDanh.trim() || null;
        payload.dateOfBirth = dateOfBirth || null;
        payload.gender = gender;
        payload.phone = phone.trim() || null;
        payload.email = email.trim() || null;
        payload.address = address.trim() || null;
      }

      const updated: ProfileResponse = await api.updateProfile(payload);
      applyProfileState(updated);
      updateStoredUser({ fullName: updated.fullName, username: updated.username });
      setProfileMsg({
        type: "success",
        text: "Cập nhật hồ sơ cá nhân thành công.",
      });
    } catch (err) {
      setProfileMsg({
        type: "error",
        text:
          err instanceof Error ? err.message : "Không thể cập nhật hồ sơ.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 6) {
      setPasswordMsg({
        type: "error",
        text: "Mật khẩu mới phải có ít nhất 6 ký tự.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: "error",
        text: "Xác nhận mật khẩu mới không khớp.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg({
        type: "success",
        text: res.message || "Đổi mật khẩu thành công.",
      });
    } catch (err) {
      setPasswordMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Đổi mật khẩu thất bại.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const initials = (profile?.fullName || "ND")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Hồ sơ cá nhân"
          description="Xem và cập nhật thông tin tài khoản, bảo mật cá nhân."
        />
        <Card>
          <p className="text-sm text-[#64748B]">Đang tải hồ sơ cá nhân...</p>
        </Card>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div>
        <PageHeader
          title="Hồ sơ cá nhân"
          description="Xem và cập nhật thông tin tài khoản, bảo mật cá nhân."
        />
        <Card>
          <p className="text-sm text-red-600">
            {loadError || "Không tìm thấy dữ liệu hồ sơ."}
          </p>
        </Card>
      </div>
    );
  }

  const scopeText = profile.team?.name
    ? `${profile.branch?.name || ""} • ${profile.team.name}`
    : profile.branch?.name || "Toàn đơn vị";

  return (
    <div>
      <PageHeader
        title="Hồ sơ cá nhân"
        description="Quản lý thông tin tài khoản, hồ sơ nhân sự liên kết và mật khẩu đăng nhập."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left summary column */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-3">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="w-24 h-24 rounded-full object-cover border-2 border-[#E2E8F0] shadow-xs"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[#2F6B4F] text-white text-2xl font-bold flex items-center justify-center shadow-xs">
                    {initials}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  title="Tải lên ảnh đại diện"
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white border border-[#E2E8F0] text-[#1E293B] shadow-sm flex items-center justify-center hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="text-xs font-medium text-[#2F6B4F] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {uploadingAvatar ? "Đang tải..." : "Đổi ảnh đại diện"}
                </button>
                {profile.avatarUrl && (
                  <>
                    <span className="text-xs text-[#CBD5E1]">•</span>
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                      className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Xóa ảnh
                    </button>
                  </>
                )}
              </div>
              {avatarMsg && (
                <p
                  className={`text-xs mb-2 ${
                    avatarMsg.type === "success" ? "text-[#2F6B4F]" : "text-red-600"
                  }`}
                >
                  {avatarMsg.text}
                </p>
              )}
              <h2 className="text-lg font-bold text-[#1E293B]">
                {profile.fullName}
              </h2>
              {profile.person?.phapDanh && (
                <p className="text-sm text-[#775A1A] font-medium mt-0.5">
                  Pháp danh: {profile.person.phapDanh}
                </p>
              )}
              <p className="text-xs text-[#64748B] mt-1">@{profile.username}</p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <Badge variant="gold">
                  {getRoleLabel(profile.role)}
                </Badge>
                <Badge variant={profile.isActive ? "success" : "danger"}>
                  {profile.isActive ? "Đang hoạt động" : "Đã khóa"}
                </Badge>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0] space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B] flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Phạm vi
                </span>
                <span className="font-medium text-[#1E293B] text-right">
                  {scopeText}
                </span>
              </div>

              {profile.person?.huynhTruong && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Mã Huynh trưởng
                  </span>
                  <Badge variant="info">{profile.person.huynhTruong.code}</Badge>
                </div>
              )}

              {profile.person?.doanSinh && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Mã Đoàn sinh
                  </span>
                  <Badge variant="info">{profile.person.doanSinh.code}</Badge>
                </div>
              )}

              {profile.person?.phone && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    Điện thoại
                  </span>
                  <span className="text-[#1E293B]">{profile.person.phone}</span>
                </div>
              )}

              {profile.person?.email && (
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[#64748B] flex items-center gap-2 shrink-0">
                    <Mail className="w-4 h-4" />
                    Email
                  </span>
                  <span className="text-[#1E293B] text-right break-all">
                    {profile.person.email}
                  </span>
                </div>
              )}

              {profile.person?.address && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#64748B] flex items-center gap-2 shrink-0">
                    <MapPin className="w-4 h-4" />
                    Địa chỉ
                  </span>
                  <span className="text-[#1E293B] text-right">
                    {profile.person.address}
                  </span>
                </div>
              )}
            </div>
          </Card>

          {profile.person?.positionAssignments &&
            profile.person.positionAssignments.length > 0 && (
              <Card title="Chức vụ đang đảm nhiệm">
                <div className="space-y-3">
                  {profile.person.positionAssignments.map((pa) => (
                    <div
                      key={pa.id}
                      className="flex items-start gap-3 p-3 rounded-lg bg-[#F4F8F6] border border-[#E2E8F0]"
                    >
                      <Award className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1E293B]">
                          {pa.position.name}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {pa.team?.name
                            ? `${pa.branch?.name || ""} • ${pa.team.name}`
                            : pa.branch?.name || "Toàn đơn vị"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
        </div>

        {/* Right edit forms column */}
        <div className="lg:col-span-7 space-y-6">
          <Card
            title="Thông tin cá nhân"
            subtitle={
              profile.person
                ? "Cập nhật họ tên và thông tin liên hệ được liên kết với hồ sơ nhân sự."
                : "Tài khoản chưa liên kết hồ sơ Huynh trưởng / Đoàn sinh; bạn có thể cập nhật tên hiển thị."
            }
          >
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileMsg && (
                <div
                  className={`px-4 py-2.5 rounded-lg text-sm border ${
                    profileMsg.type === "success"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  {profileMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                    Tên đăng nhập
                  </label>
                  <input
                    type="text"
                    value={profile.username}
                    disabled
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] bg-slate-50 text-[#64748B] cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                    Họ và tên <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                  />
                </div>
              </div>

              {profile.person && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        Pháp danh
                      </label>
                      <input
                        type="text"
                        value={phapDanh}
                        onChange={(e) => setPhapDanh(e.target.value)}
                        placeholder="VD: Nguyên Minh"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        Ngày sinh
                      </label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        Giới tính
                      </label>
                      <select
                        value={gender}
                        onChange={(e) =>
                          setGender(
                            e.target.value as "MALE" | "FEMALE" | "OTHER",
                          )
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] bg-white focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        Số điện thoại
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="090xxxxxxx"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                        Email
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@example.com"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                      Địa chỉ
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Nhập địa chỉ liên hệ"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                    />
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#1E4634] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                  </span>
                </button>
              </div>
            </form>
          </Card>

          <Card
            title="Đổi mật khẩu"
            subtitle="Sử dụng mật khẩu tối thiểu 6 ký tự để bảo vệ tài khoản của bạn."
          >
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordMsg && (
                <div
                  className={`px-4 py-2.5 rounded-lg text-sm border ${
                    passwordMsg.type === "success"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  {passwordMsg.text}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                  Mật khẩu hiện tại <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                    Mật khẩu mới <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                    Xác nhận mật khẩu mới{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/20 focus:border-[#2F6B4F]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C6A15B] text-[#1E4634] text-sm font-semibold hover:bg-[#b59049] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {savingPassword ? "Đang cập nhật..." : "Đổi mật khẩu"}
                  </span>
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
