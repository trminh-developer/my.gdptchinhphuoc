import React, { useEffect, useState } from "react";
import { Plus, Search, Eye, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Avatar } from "../../components/ui/Avatar";
import { api } from "../../services/api";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  PAUSED: "Tạm ngừng",
  INACTIVE: "Ngừng công tác",
};

const emptyForm = {
  code: "",
  fullName: "",
  phapDanh: "",
  dateOfBirth: "1995-01-01",
  gender: "MALE",
  phone: "",
  email: "",
  address: "",
  branchId: "",
  positionId: "",
  status: "ACTIVE",
};

export function HuynhTruongPage() {
  const [items, setItems] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<any | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [originalAssignmentId, setOriginalAssignmentId] = useState<string | null>(null);
  const [originalPositionId, setOriginalPositionId] = useState<string>("");
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const [hts, brs, pos] = await Promise.all([
      api.getHuynhTruongs(),
      api.getBranches(),
      api.getPositions(),
    ]);
    setItems(hts);
    setBranches(brs);
    setPositions(pos.filter((p: any) => p.targetType === "HUYNH_TRUONG"));
    setSelectedIds((prev) => prev.filter((id) => hts.some((h: any) => h.id === id)));
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const filtered = items.filter((h) => {
    const q = query.toLowerCase();
    return (
      h.person?.fullName?.toLowerCase().includes(q) ||
      h.person?.phapDanh?.toLowerCase().includes(q) ||
      h.code?.toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setEditingId(null);
    setEditingPersonId(null);
    setOriginalAssignmentId(null);
    setOriginalPositionId("");
    setError(null);
    setForm({ ...emptyForm, code: `HT${String(items.length + 1).padStart(3, "0")}` });
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    const activeAsg = item.person?.positionAssignments?.[0] || null;
    setEditingId(item.id);
    setEditingPersonId(item.personId);
    setOriginalAssignmentId(activeAsg?.id || null);
    setOriginalPositionId(activeAsg?.positionId || "");
    setError(null);
    setForm({
      code: item.code,
      fullName: item.person?.fullName || "",
      phapDanh: item.person?.phapDanh || "",
      dateOfBirth: item.person?.dateOfBirth
        ? new Date(item.person.dateOfBirth).toISOString().slice(0, 10)
        : "1995-01-01",
      gender: item.person?.gender || "MALE",
      phone: item.person?.phone || "",
      email: item.person?.email || "",
      address: item.person?.address || "",
      branchId: item.branchId || "",
      positionId: activeAsg?.positionId || "",
      status: item.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Bạn có chắc muốn xóa Huynh trưởng này?")) return;
    try {
      await api.deleteHuynhTruong(id);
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
    filtered.length > 0 && filtered.every((h) => selectedIds.includes(h.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      const filteredSet = new Set(filtered.map((h) => h.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((h) => h.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Bạn có chắc muốn xóa ${selectedIds.length} Huynh trưởng đã chọn?`)) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteHuynhTruong(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(`Có ${failed} hồ sơ không thể xóa (ví dụ: gắn với tài khoản Quản trị viên).`);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { positionId, ...rest } = form;
      const payload = {
        ...rest,
        branchId: rest.branchId || null,
        email: rest.email || null,
        phapDanh: rest.phapDanh || null,
      };
      const today = new Date().toISOString().slice(0, 10);
      const selectedPos = positions.find((p) => p.id === positionId);

      if (editingId) {
        await api.updateHuynhTruong(editingId, payload);
        if (positionId !== originalPositionId && editingPersonId) {
          if (originalAssignmentId) {
            await api.endPositionAssignment(originalAssignmentId, {
              endDate: today,
              note: "Cập nhật chức vụ từ hồ sơ Huynh trưởng",
            });
          }
          if (selectedPos) {
            await api.assignPosition({
              personId: editingPersonId,
              positionId: selectedPos.id,
              scopeType: selectedPos.scopeType,
              branchId: selectedPos.scopeType === "BRANCH" ? payload.branchId : null,
              startDate: today,
              replaceExisting: true,
            });
          }
        }
      } else {
        const created = await api.createHuynhTruong(payload);
        if (selectedPos && created?.personId) {
          await api.assignPosition({
            personId: created.personId,
            positionId: selectedPos.id,
            scopeType: selectedPos.scopeType,
            branchId: selectedPos.scopeType === "BRANCH" ? payload.branchId : null,
            startDate: today,
            replaceExisting: true,
          });
        }
        if (created?.provisionedAccount) {
          alert(
            `Đã thêm Huynh trưởng và tự động cấp tài khoản:\n- Tên đăng nhập: ${created.provisionedAccount.username}\n- Mật khẩu mặc định: ${created.provisionedAccount.defaultPassword}`
          );
        }
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu thất bại.");
    }
  };

  return (
    <div>
      <PageHeader
        title="Quản lý Huynh trưởng"
        description="Danh sách Huynh trưởng Ban Thường Vụ và phụ trách các Ngành."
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
              Thêm Huynh trưởng
            </button>
          </div>
        }
      />

      <Card>
        <div className="mb-4 flex items-center gap-2 bg-[#F4F8F6] border border-[#E2E8F0] rounded-lg px-3 py-2 w-full sm:max-w-sm">
          <Search className="w-4 h-4 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã, họ tên, pháp danh..."
            className="bg-transparent text-sm w-full focus:outline-none"
          />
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
                <th className="px-4 py-3 font-semibold">Đơn vị / Ngành</th>
                <th className="px-4 py-3 font-semibold">Chức vụ</th>
                <th className="px-4 py-3 font-semibold">Điện thoại</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((ht) => {
                const posNames =
                  ht.person?.positionAssignments?.map((pa: any) => pa.position?.name).join(", ") ||
                  "—";
                return (
                  <tr key={ht.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(ht.id)}
                        onChange={() => toggleSelect(ht.id)}
                        className="rounded border-[#E2E8F0] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">{ht.code}</td>
                    <td className="px-4 py-3 font-semibold text-[#1E293B]">
                      {ht.person?.fullName}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{ht.person?.phapDanh || "—"}</td>
                    <td className="px-4 py-3">
                      {ht.branch?.name ? `Ngành ${ht.branch.name}` : "Ban Thường Vụ"}
                    </td>
                    <td className="px-4 py-3 text-[#2F6B4F] font-medium">{posNames}</td>
                    <td className="px-4 py-3 text-[#64748B]">{ht.person?.phone || "—"}</td>
                    <td className="px-4 py-3">
                      <Badge variant={ht.status === "ACTIVE" ? "success" : "warning"}>
                        {STATUS_LABEL[ht.status] || ht.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setViewingItem(ht)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Xem thông tin"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(ht)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(ht.id)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Xóa"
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
        title={editingId ? "Cập nhật Huynh trưởng" : "Thêm Huynh trưởng mới"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Mã Huynh trưởng</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Họ và tên</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Pháp danh</label>
              <input
                type="text"
                value={form.phapDanh}
                onChange={(e) => setForm({ ...form, phapDanh: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Giới tính</label>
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
              <label className="block text-xs font-semibold mb-1">Ngành phụ trách</label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">Ban Thường Vụ</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    Ngành {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Chức vụ</label>
              <select
                value={form.positionId}
                onChange={(e) => {
                  const posId = e.target.value;
                  const pos = positions.find((p) => p.id === posId);
                  let nextBranchId = form.branchId;
                  if (pos?.scopeType === "BRANCH" && !nextBranchId) {
                    nextBranchId = branches[0]?.id || "";
                  } else if (pos?.scopeType === "UNIT") {
                    nextBranchId = "";
                  }
                  setForm({ ...form, positionId: posId, branchId: nextBranchId });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">-- Chưa bổ nhiệm --</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Trạng thái</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="PAUSED">Tạm ngừng</option>
                <option value="INACTIVE">Ngừng công tác</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Điện thoại</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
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
        title="Thông tin Huynh trưởng"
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
                <p className="text-xs text-[#64748B]">Ngành phụ trách</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.branch?.name ? `Ngành ${viewingItem.branch.name}` : "Ban Thường Vụ"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Chức vụ</p>
                <p className="text-[#2F6B4F] font-medium mt-0.5">
                  {viewingItem.person?.positionAssignments?.length
                    ? viewingItem.person.positionAssignments
                        .map((pa: any) => pa.position?.name)
                        .filter(Boolean)
                        .join(", ")
                    : "Huynh trưởng"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Điện thoại</p>
                <p className="text-[#1E293B] mt-0.5">
                  {viewingItem.person?.phone || "—"}
                </p>
              </div>
              <div>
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
