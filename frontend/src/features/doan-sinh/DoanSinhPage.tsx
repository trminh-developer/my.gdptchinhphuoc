import React, { useEffect, useState } from "react";
import { Plus, Search, Eye, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Avatar } from "../../components/ui/Avatar";
import { api } from "../../services/api";
import { getSession, setSession } from "../../utils/storage";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang sinh hoạt",
  PAUSED: "Tạm ngừng",
  TRANSFERRED: "Chuyển đi",
  LEFT: "Đã rời đoàn",
};

const emptyForm = {
  code: "",
  fullName: "",
  phapDanh: "",
  dateOfBirth: "2014-01-01",
  gender: "MALE",
  phone: "",
  address: "",
  currentBranchId: "",
  currentTeamId: "",
  positionId: "",
  status: "ACTIVE",
};

export function DoanSinhPage() {
  const [items, setItems] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [query, setQuery] = useState(() => getSession("gdpt_ds_query", ""));
  const [branchFilter, setBranchFilter] = useState(() =>
    getSession("gdpt_ds_branch", "ALL"),
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<any | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [originalPositionId, setOriginalPositionId] = useState<string>("");
  const [originalAssignmentId, setOriginalAssignmentId] = useState<
    string | null
  >(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const [ds, brs, tms, pos] = await Promise.all([
      api.getDoanSinhs(),
      api.getBranches(),
      api.getTeams(),
      api.getPositions(),
    ]);
    setItems(ds);
    setBranches(brs);
    setTeams(tms);
    setPositions(pos);
    setSelectedIds((prev) =>
      prev.filter((id) => ds.some((d: any) => d.id === id)),
    );
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const filtered = items.filter((ds) => {
    const q = query.toLowerCase();
    const matchesQuery =
      ds.person?.fullName?.toLowerCase().includes(q) ||
      ds.person?.phapDanh?.toLowerCase().includes(q) ||
      ds.code?.toLowerCase().includes(q);
    const matchesBranch =
      branchFilter === "ALL" || ds.currentBranchId === branchFilter;
    return matchesQuery && matchesBranch;
  });

  const openAdd = () => {
    const defaultBranchId = branches[0]?.id || "";
    const defaultTeamId =
      teams.find((t) => t.branchId === defaultBranchId)?.id || "";
    setEditingId(null);
    setEditingPersonId(null);
    setOriginalPositionId("");
    setOriginalAssignmentId(null);
    setError(null);
    setForm({
      ...emptyForm,
      code: `DS${String(items.length + 1).padStart(3, "0")}`,
      currentBranchId: defaultBranchId,
      currentTeamId: defaultTeamId,
      positionId: "",
    });
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    const activeAssign = item.person?.positionAssignments?.[0];
    const currentPosId = activeAssign?.positionId || "";
    setEditingId(item.id);
    setEditingPersonId(item.personId || item.person?.id || null);
    setOriginalPositionId(currentPosId);
    setOriginalAssignmentId(activeAssign?.id || null);
    setError(null);
    setForm({
      code: item.code,
      fullName: item.person?.fullName || "",
      phapDanh: item.person?.phapDanh || "",
      dateOfBirth: item.person?.dateOfBirth
        ? new Date(item.person.dateOfBirth).toISOString().slice(0, 10)
        : "2014-01-01",
      gender: item.person?.gender || "MALE",
      phone: item.person?.phone || "",
      address: item.person?.address || "",
      currentBranchId: item.currentBranchId || "",
      currentTeamId: item.currentTeamId || "",
      positionId: currentPosId,
      status: item.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Bạn có chắc muốn xóa Đoàn sinh này?")) return;
    try {
      await api.deleteDoanSinh(id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể xóa.");
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allSelected =
    filtered.length > 0 && filtered.every((d) => selectedIds.includes(d.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      const filteredSet = new Set(filtered.map((d) => d.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((d) => d.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa ${selectedIds.length} Đoàn sinh đã chọn?`,
      )
    ) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteDoanSinh(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(`Có ${failed} hồ sơ không thể xóa.`);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const today = new Date().toISOString().slice(0, 10);
    try {
      if (editingId) {
        await api.updateDoanSinh(editingId, {
          fullName: form.fullName,
          phapDanh: form.phapDanh || null,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          phone: form.phone || null,
          address: form.address || null,
          status: form.status,
        });

        if (editingPersonId && form.positionId !== originalPositionId) {
          if (originalAssignmentId) {
            await api.endPositionAssignment(originalAssignmentId, {
              endDate: today,
              note: "Cập nhật chức vụ từ hồ sơ Đoàn sinh",
            });
          }
          if (form.positionId && form.currentTeamId) {
            await api.assignPosition({
              personId: editingPersonId,
              positionId: form.positionId,
              scopeType: "TEAM",
              branchId: form.currentBranchId,
              teamId: form.currentTeamId,
              startDate: today,
              replaceExisting: true,
            });
          }
        }
      } else {
        const created = await api.createDoanSinh({
          code: form.code,
          fullName: form.fullName,
          phapDanh: form.phapDanh || null,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          phone: form.phone || null,
          address: form.address || null,
          currentBranchId: form.currentBranchId,
          currentTeamId: form.currentTeamId || null,
          status: form.status,
        });
        if (form.positionId && form.currentTeamId && created?.personId) {
          await api.assignPosition({
            personId: created.personId,
            positionId: form.positionId,
            scopeType: "TEAM",
            branchId: form.currentBranchId,
            teamId: form.currentTeamId,
            startDate: today,
            replaceExisting: true,
          });
        }
        if (created?.provisionedAccount) {
          alert(
            `Đã thêm Đoàn sinh và tự động cấp tài khoản:\n- Tên đăng nhập: ${created.provisionedAccount.username}\n- Mật khẩu: ${created.provisionedAccount.defaultPassword}`,
          );
        }
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu thất bại.");
    }
  };

  const availableTeams = teams.filter(
    (t) => t.branchId === form.currentBranchId,
  );
  const availableTeamPositions = positions.filter(
    (p) =>
      p.scopeType === "TEAM" &&
      (!p.branchId || p.branchId === form.currentBranchId),
  );

  return (
    <div>
      <PageHeader
        title="Quản lý Đoàn sinh"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Xóa đã chọn ({selectedIds.length})
              </button>
            )}
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm Đoàn sinh
            </button>
          </div>
        }
      />

      <Card>
        <div className="mb-4 flex flex-col sm:flex-row gap-3">
          <div className="flex items-center gap-2 bg-[#F4F8F6] border border-[#E2E8F0] rounded-lg px-3 py-2 flex-1 w-full sm:max-w-sm">
            <Search className="w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSession("gdpt_ds_query", e.target.value);
              }}
              placeholder="Tìm theo mã, họ tên, pháp danh..."
              className="bg-transparent text-sm w-full focus:outline-none"
            />
          </div>
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setSession("gdpt_ds_branch", e.target.value);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          >
            <option value="ALL">Tất cả Ngành</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Ngành {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F8F6] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-[#E2E8F0] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3 font-semibold">Mã</th>
                <th className="px-4 py-3 font-semibold">Họ và tên</th>
                <th className="px-4 py-3 font-semibold">Pháp danh</th>
                <th className="px-4 py-3 font-semibold">Ngành</th>
                <th className="px-4 py-3 font-semibold">Đội</th>
                <th className="px-4 py-3 font-semibold">Chức vụ</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((ds) => {
                const pos =
                  ds.person?.positionAssignments
                    ?.map((pa: any) => pa.position?.name)
                    .join(", ") || "—";
                return (
                  <tr key={ds.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(ds.id)}
                        onChange={() => toggleSelect(ds.id)}
                        className="rounded border-[#E2E8F0] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                      {ds.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1E293B]">
                      {ds.person?.fullName}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {ds.person?.phapDanh || "—"}
                    </td>
                    <td className="px-4 py-3">{ds.currentBranch?.name}</td>
                    <td className="px-4 py-3">{ds.currentTeam?.name || "—"}</td>
                    <td className="px-4 py-3 text-[#2F6B4F] font-medium">
                      {pos}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={ds.status === "ACTIVE" ? "success" : "warning"}
                      >
                        {STATUS_LABEL[ds.status] || ds.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setViewingItem(ds)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Xem thông tin"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(ds)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(ds.id)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
        title={editingId ? "Cập nhật Đoàn sinh" : "Thêm Đoàn sinh mới"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Mã Đoàn sinh
              </label>
              <input
                type="text"
                value={form.code}
                disabled={Boolean(editingId)}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-100"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Họ và tên
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Pháp danh
              </label>
              <input
                type="text"
                value={form.phapDanh}
                onChange={(e) => setForm({ ...form, phapDanh: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Giới tính
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Ngày sinh
              </label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) =>
                  setForm({ ...form, dateOfBirth: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            {!editingId && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Ngành
                  </label>
                  <select
                    value={form.currentBranchId}
                    onChange={(e) => {
                      const bId = e.target.value;
                      const firstTeam =
                        teams.find((t) => t.branchId === bId)?.id || "";
                      setForm({
                        ...form,
                        currentBranchId: bId,
                        currentTeamId: firstTeam,
                        positionId: "",
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                    required
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        Ngành {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Đội
                  </label>
                  <select
                    value={form.currentTeamId}
                    onChange={(e) =>
                      setForm({ ...form, currentTeamId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  >
                    {availableTeams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">
                Chức vụ trong Đội
              </label>
              <select
                value={form.positionId}
                disabled={!form.currentTeamId}
                onChange={(e) =>
                  setForm({ ...form, positionId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-100"
              >
                <option value="">
                  {form.currentTeamId
                    ? "-- Đoàn sinh (Không giữ chức vụ) --"
                    : "-- Cần thuộc 1 Đội để giữ chức vụ --"}
                </option>
                {availableTeamPositions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Trạng thái
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="ACTIVE">Đang sinh hoạt</option>
                <option value="PAUSED">Tạm ngừng</option>
                <option value="TRANSFERRED">Chuyển đi</option>
                <option value="LEFT">Đã rời đoàn</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold bg-[#2F6B4F] text-white rounded-lg hover:bg-[#1E4634] cursor-pointer"
            >
              Lưu
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title="Thông tin Đoàn sinh"
      >
        {viewingItem && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F4F8F6] border border-[#E2E8F0]">
              <Avatar
                src={viewingItem.person?.user?.avatarUrl}
                name={viewingItem.person?.fullName}
                sizeClassName="w-16 h-16"
                textClassName="text-lg"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-base text-[#1E293B] truncate">
                  {viewingItem.person?.fullName || "—"}
                </p>
                {viewingItem.person?.phapDanh && (
                  <p className="text-xs text-[#64748B] mt-0.5 truncate">
                    Pháp danh: {viewingItem.person.phapDanh}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="text-xs font-mono font-semibold text-[#1E293B] bg-white px-2 py-0.5 rounded border border-[#E2E8F0]">
                    {viewingItem.code}
                  </span>
                  <Badge variant={viewingItem.status === "ACTIVE" ? "success" : "warning"}>
                    {STATUS_LABEL[viewingItem.status] || viewingItem.status}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#64748B]">Họ và tên</p>
                <p className="font-semibold text-[#1E293B] mt-0.5">
                  {viewingItem.person?.fullName || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Pháp danh</p>
                <p className="font-medium text-[#1E293B] mt-0.5">
                  {viewingItem.person?.phapDanh || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Giới tính</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.person?.gender === "MALE"
                    ? "Nam"
                    : viewingItem.person?.gender === "FEMALE"
                      ? "Nữ"
                      : "Khác"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Ngày sinh</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.person?.dateOfBirth
                    ? new Date(viewingItem.person.dateOfBirth).toLocaleDateString("vi-VN")
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Ngành</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.currentBranch?.name || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Đội</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.currentTeam?.name || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Chức vụ</p>
                <p className="text-[#2F6B4F] font-medium mt-0.5">
                  {viewingItem.person?.positionAssignments?.[0]?.position?.name || "Đoàn sinh"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Điện thoại</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.person?.phone || "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-[#64748B]">Email</p>
                <p className="text-[#1E293B] mt-0.5 break-all">
                  {viewingItem.person?.email || "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-[#64748B]">Địa chỉ</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.person?.address || "—"}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const item = viewingItem;
                  setViewingItem(null);
                  openEdit(item);
                }}
                className="px-4 py-2 text-sm font-semibold bg-[#2F6B4F] text-white rounded-lg hover:bg-[#1E4634] cursor-pointer"
              >
                Chỉnh sửa
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
