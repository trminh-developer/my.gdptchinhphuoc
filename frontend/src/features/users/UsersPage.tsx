import React, { useEffect, useState } from "react";
import { Eye, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { api, getStoredUser, updateStoredUser } from "../../services/api";

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Quản trị viên",
  GIA_TRUONG: "Gia Trưởng",
  BAN_THUONG_VU: "Ban Thường vụ",
  DOAN_TRUONG: "Đoàn trưởng",
  DOAN_PHO: "Đoàn phó",
  PHU_TRACH_DOI: "Phụ trách đội",
  DOAN_SINH: "Đoàn sinh",
};

export function UsersPage() {
  const currentUser = getStoredUser();
  const isAdmin = currentUser?.role === "ADMIN";
  const [users, setUsers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [huynhTruongs, setHuynhTruongs] = useState<any[]>([]);
  const [doanSinhs, setDoanSinhs] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("DOAN_TRUONG");
  const [branchId, setBranchId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [personId, setPersonId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [avatarModalUser, setAvatarModalUser] = useState<any | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const loadData = async () => {
    setLoadError(null);
    const [u, b, t, hts, dss] = await Promise.all([
      api.getUsers(),
      api.getBranches(),
      api.getTeams(),
      api.getHuynhTruongs().catch(() => []),
      api.getDoanSinhs().catch(() => []),
    ]);
    setUsers(u);
    setBranches(b);
    setTeams(t);
    setHuynhTruongs(hts);
    setDoanSinhs(dss);
    setSelectedIds((prev) =>
      prev.filter((id) => u.some((x: any) => x.id === id)),
    );
  };

  useEffect(() => {
    loadData().catch((err) => {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Không có quyền truy cập danh sách tài khoản.",
      );
    });
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createUser({
        username,
        password,
        fullName,
        role,
        branchId: branchId || null,
        teamId: teamId || null,
        personId: personId || null,
      });
      setModalOpen(false);
      setUsername("");
      setPassword("");
      setFullName("");
      setBranchId("");
      setTeamId("");
      setPersonId("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo tài khoản thất bại.");
    }
  };

  const toggleActive = async (user: any) => {
    try {
      await api.updateUser(user.id, { isActive: !user.isActive });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể cập nhật.");
    }
  };

  const handleDelete = async (user: any) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa tài khoản "${user.username}" (${user.fullName})?`,
      )
    ) {
      return;
    }
    try {
      await api.deleteUser(user.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể xóa tài khoản.");
    }
  };

  const deletableUsers = users.filter(
    (u) => isAdmin && u.id !== currentUser?.id && u.role !== "ADMIN",
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allSelected =
    deletableUsers.length > 0 &&
    deletableUsers.every((u) => selectedIds.includes(u.id));

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : deletableUsers.map((u) => u.id));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa ${selectedIds.length} tài khoản đã chọn?`,
      )
    ) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteUser(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(`Có ${failed} tài khoản không thể xóa.`);
    }
  };

  const handleResetPassword = async (user: any) => {
    if (
      !window.confirm(
        `Đặt lại mật khẩu tài khoản "${user.username}" về mặc định 123456?`,
      )
    ) {
      return;
    }
    try {
      const res = await api.resetUserPassword(user.id);
      alert(res?.message || "Đã đặt lại mật khẩu về mặc định 123456.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể đặt lại mật khẩu.");
    }
  };

  const openAvatarModal = (user: any) => {
    setAvatarModalUser(user);
    setRemoveReason("");
    setAvatarError(null);
  };

  const handleRemoveUserAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!avatarModalUser) return;
    const trimmed = removeReason.trim();
    if (!trimmed) {
      setAvatarError("Vui lòng nhập nội dung / lý do xóa ảnh đại diện.");
      return;
    }
    setRemovingAvatar(true);
    setAvatarError(null);
    try {
      await api.removeUserAvatar(avatarModalUser.id, trimmed);
      if (avatarModalUser.id === currentUser?.id) {
        updateStoredUser({ avatarUrl: null });
      }
      setAvatarModalUser(null);
      setRemoveReason("");
      await loadData();
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Không thể xóa ảnh đại diện.",
      );
    } finally {
      setRemovingAvatar(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Tài khoản & Phân quyền (RBAC)"
        description="Quản lý tài khoản đăng nhập và phạm vi phân quyền theo đơn vị / ngành / đội."
        actions={
          isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Xóa đã chọn ({selectedIds.length})
                </button>
              )}
              <button
                onClick={() => {
                  setError(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm tài khoản
              </button>
            </div>
          ) : undefined
        }
      />

      {loadError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F8F6] text-[#64748B] text-xs uppercase">
              <tr>
                {isAdmin && (
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={deletableUsers.length === 0}
                      className="rounded border-[#E2E8F0] cursor-pointer disabled:opacity-40"
                    />
                  </th>
                )}
                <th className="px-4 py-3 font-semibold">Tên đăng nhập</th>
                <th className="px-4 py-3 font-semibold">Họ và tên</th>
                <th className="px-4 py-3 font-semibold">Vai trò</th>
                <th className="px-4 py-3 font-semibold">Phạm vi</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {users.map((u) => {
                const canDelete =
                  isAdmin && u.id !== currentUser?.id && u.role !== "ADMIN";
                return (
                  <tr key={u.id} className="hover:bg-[#F7F9FC]">
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          disabled={!canDelete}
                          checked={selectedIds.includes(u.id)}
                          onChange={() => toggleSelect(u.id)}
                          className="rounded border-[#E2E8F0] cursor-pointer disabled:opacity-30"
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#2F6B4F]">
                      {u.username}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1E293B]">
                      <div className="flex items-center gap-2.5">
                        {u.avatarUrl ? (
                          <button
                            type="button"
                            onClick={() => openAvatarModal(u)}
                            title="Xem ảnh đại diện"
                            className="shrink-0 rounded-full overflow-hidden border border-[#E2E8F0] hover:ring-2 hover:ring-[#2F6B4F]/40 cursor-pointer"
                          >
                            <img
                              src={u.avatarUrl}
                              alt={u.fullName}
                              className="w-7 h-7 object-cover"
                            />
                          </button>
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-[#E2E8F0] text-[#475569] text-[10px] font-bold flex items-center justify-center shrink-0">
                            {(u.fullName || "U")
                              .split(" ")
                              .filter(Boolean)
                              .slice(-2)
                              .map((w: string) => w[0])
                              .join("")
                              .toUpperCase()}
                          </span>
                        )}
                        <span>{u.fullName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B]" />
                        {ROLE_LABEL[u.role] || u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {u.branch?.name
                        ? `Ngành ${u.branch.name}`
                        : "Toàn đơn vị"}
                      {u.team?.name ? ` · ${u.team.name}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? "success" : "danger"}>
                        {u.isActive ? "Hoạt động" : "Đã khóa"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin &&
                      u.id !== currentUser?.id &&
                      u.role !== "ADMIN" ? (
                        <div className="inline-flex items-center gap-3">
                          {u.avatarUrl && (
                            <button
                              onClick={() => openAvatarModal(u)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6B4F] hover:underline cursor-pointer"
                              title="Xem / xóa ảnh đại diện"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Xem ảnh
                            </button>
                          )}
                          <button
                            onClick={() => handleResetPassword(u)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                            title="Đặt lại mật khẩu mặc định 123456"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset MK
                          </button>
                          <button
                            onClick={() => toggleActive(u)}
                            className="text-xs font-medium text-[#2F6B4F] hover:underline cursor-pointer"
                          >
                            {u.isActive ? "Khóa" : "Mở khóa"}
                          </button>
                          <button
                            onClick={() => handleDelete(u)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Xóa
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-3">
                          {u.avatarUrl && (
                            <button
                              onClick={() => openAvatarModal(u)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6B4F] hover:underline cursor-pointer"
                              title="Xem ảnh đại diện"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Xem ảnh
                            </button>
                          )}
                          <span className="text-xs text-[#94A3B8]">
                            {u.id === currentUser?.id
                              ? "Tài khoản Admin🚫"
                              : u.role === "ADMIN"
                                ? "Quản trị viên"
                                : "Chỉ xem"}
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tạo tài khoản mới"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Tên đăng nhập
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mật khẩu</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Họ và tên
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Liên kết hồ sơ nhân sự (tùy chọn)
            </label>
            <select
              value={personId}
              onChange={(e) => {
                const pId = e.target.value;
                setPersonId(pId);
                const ht = huynhTruongs.find((h) => h.personId === pId);
                const ds = doanSinhs.find((d) => d.personId === pId);
                if (ht) {
                  if (!fullName) setFullName(ht.person?.fullName || "");
                  setBranchId(ht.branchId || "");
                  setTeamId("");
                } else if (ds) {
                  if (!fullName) setFullName(ds.person?.fullName || "");
                  setBranchId(ds.currentBranchId || "");
                  setTeamId(ds.currentTeamId || "");
                }
              }}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            >
              <option value="">-- Không liên kết --</option>
              {huynhTruongs
                .filter((h) => !users.some((u) => u.personId === h.personId))
                .map((h) => (
                  <option key={h.personId} value={h.personId}>
                    [HT] {h.code} — {h.person?.fullName}
                  </option>
                ))}
              {doanSinhs
                .filter((d) => !users.some((u) => u.personId === d.personId))
                .map((d) => (
                  <option key={d.personId} value={d.personId}>
                    [ĐS] {d.code} — {d.person?.fullName}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Vai trò
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                {Object.entries(ROLE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Ngành (nếu có)
              </label>
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setTeamId("");
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">Toàn đơn vị</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    Ngành {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {branchId && (role === "PHU_TRACH_DOI" || role === "DOAN_SINH") && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                Đội (nếu có)
              </label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">-- Chưa chọn đội --</option>
                {teams
                  .filter((t) => t.branchId === branchId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold bg-[#2F6B4F] text-white rounded-lg cursor-pointer"
            >
              Tạo tài khoản
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(avatarModalUser)}
        onClose={() => setAvatarModalUser(null)}
        title="Ảnh đại diện tài khoản"
      >
        {avatarModalUser && (
          <div className="space-y-4">
            <div className="flex flex-col items-center text-center">
              {avatarModalUser.avatarUrl ? (
                <img
                  src={avatarModalUser.avatarUrl}
                  alt={avatarModalUser.fullName}
                  className="w-40 h-40 rounded-full object-cover border-2 border-[#E2E8F0] shadow-xs"
                />
              ) : (
                <div className="w-40 h-40 rounded-full bg-slate-100 text-[#64748B] flex items-center justify-center text-sm">
                  Chưa có ảnh đại diện
                </div>
              )}
              <p className="mt-3 font-semibold text-[#1E293B]">
                {avatarModalUser.fullName}
              </p>
              <p className="text-xs text-[#64748B]">
                @{avatarModalUser.username} · {ROLE_LABEL[avatarModalUser.role] || avatarModalUser.role}
              </p>
            </div>

            {isAdmin &&
              avatarModalUser.avatarUrl &&
              (avatarModalUser.id === currentUser?.id ||
                avatarModalUser.role !== "ADMIN") && (
                <form onSubmit={handleRemoveUserAvatar} className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                  {avatarError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {avatarError}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                      Nội dung / lý do xóa ảnh (nếu vi phạm) <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={removeReason}
                      onChange={(e) => setRemoveReason(e.target.value)}
                      placeholder="VD: Ảnh đại diện không phù hợp nội quy đơn vị..."
                      required
                      maxLength={500}
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAvatarModalUser(null)}
                      className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      disabled={removingAvatar}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      {removingAvatar ? "Đang xóa..." : "Xóa ảnh đại diện"}
                    </button>
                  </div>
                </form>
              )}
          </div>
        )}
      </Modal>
    </div>
  );
}
