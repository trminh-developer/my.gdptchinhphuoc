import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { api } from "../../services/api";

const emptyForm = {
  code: "",
  name: "",
  genderGroup: "",
  teamLeaderTitle: "Đội trưởng",
  teamDeputyTitle: "Đội phó",
  displayOrder: 0,
};

export function BranchesPage() {
  const [branches, setBranches] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const data = await api.getBranches();
    setBranches(data);
    setSelectedIds((prev) =>
      prev.filter((id) => data.some((b: any) => b.id === id)),
    );
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    setForm({ ...emptyForm, displayOrder: branches.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditingId(b.id);
    setError(null);
    setForm({
      code: b.code || "",
      name: b.name || "",
      genderGroup: b.genderGroup || "",
      teamLeaderTitle: b.teamLeaderTitle || "Đội trưởng",
      teamDeputyTitle: b.teamDeputyTitle || "Đội phó",
      displayOrder: b.displayOrder ?? 0,
    });
    setModalOpen(true);
  };

  const handleDelete = async (b: any) => {
    if (!window.confirm(`Bạn có chắc muốn xóa Ngành "${b.name}"?`)) return;
    try {
      await api.deleteBranch(b.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể xóa ngành.");
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allSelected =
    branches.length > 0 && branches.every((b) => selectedIds.includes(b.id));

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : branches.map((b) => b.id));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa ${selectedIds.length} Ngành đã chọn?`,
      )
    ) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteBranch(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(
        `Có ${failed} ngành không thể xóa vì đang có đội hoặc nhân sự trực thuộc.`,
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        ...form,
        genderGroup: form.genderGroup || null,
        displayOrder: Number(form.displayOrder) || 0,
      };
      if (editingId) {
        await api.updateBranch(editingId, payload);
      } else {
        await api.createBranch(payload);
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
        title="Quản lý Ngành"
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
              Thêm Ngành
            </button>
          </div>
        }
      />

      <Card>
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
                <th className="px-4 py-3 font-semibold">Tên Ngành</th>
                <th className="px-4 py-3 font-semibold">Đoàn trưởng</th>
                <th className="px-4 py-3 font-semibold">Đoàn phó</th>
                <th className="px-4 py-3 font-semibold">Chức danh đội</th>
                <th className="px-4 py-3 font-semibold text-center">Số đội</th>
                <th className="px-4 py-3 font-semibold text-center">
                  Đoàn sinh
                </th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {branches.map((b) => {
                const dt = b.positionAssignments?.find(
                  (pa: any) => pa.position?.code === "DOAN_TRUONG",
                );
                const dps =
                  b.positionAssignments?.filter(
                    (pa: any) => pa.position?.code === "DOAN_PHO",
                  ) || [];
                let vacant = dt ? 0 : 1;
                for (const t of b.teams || []) {
                  if (
                    !t.positionAssignments?.some(
                      (pa: any) => pa.position?.isPrimary,
                    )
                  )
                    vacant++;
                  if (
                    !t.positionAssignments?.some(
                      (pa: any) => !pa.position?.isPrimary,
                    )
                  )
                    vacant++;
                }
                return (
                  <tr key={b.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(b.id)}
                        onChange={() => toggleSelect(b.id)}
                        className="rounded border-[#E2E8F0] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-[#64748B]">
                      {b.code}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#2F6B4F]">
                      {b.name}
                    </td>
                    <td className="px-4 py-3.5">
                      {dt ? (
                        dt.person.fullName
                      ) : (
                        <Badge variant="warning">Chưa bổ nhiệm</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#64748B]">
                      {dps.length > 0
                        ? dps.map((d: any) => d.person.fullName).join(", ")
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {b.teamLeaderTitle} / {b.teamDeputyTitle}
                    </td>
                    <td className="px-4 py-3.5 text-center font-medium">
                      {b.teams?.length ?? 0}
                    </td>
                    <td className="px-4 py-3.5 text-center font-semibold text-[#1E293B]">
                      {b._count?.currentDoanSinhs ?? 0}
                    </td>
                    <td className="px-4 py-3.5">
                      {vacant > 0 ? (
                        <Badge variant="warning">Thiếu {vacant} vị trí</Badge>
                      ) : (
                        <Badge variant="success">Đủ định biên</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(b)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(b)}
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
        title={editingId ? "Cập nhật Ngành" : "Thêm Ngành mới"}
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
                Mã Ngành
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="VD: THIEU_NAM"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Tên Ngành
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Thiếu Nam"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Chức danh trưởng đội
              </label>
              <input
                type="text"
                value={form.teamLeaderTitle}
                onChange={(e) =>
                  setForm({ ...form, teamLeaderTitle: e.target.value })
                }
                placeholder="Đội trưởng / Chúng trưởng / Đầu đàn"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Chức danh phó đội
              </label>
              <input
                type="text"
                value={form.teamDeputyTitle}
                onChange={(e) =>
                  setForm({ ...form, teamDeputyTitle: e.target.value })
                }
                placeholder="Đội phó / Chúng phó / Thứ đàn"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Nhóm giới tính
              </label>
              <select
                value={form.genderGroup}
                onChange={(e) =>
                  setForm({ ...form, genderGroup: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">Không phân biệt</option>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Thứ tự hiển thị
              </label>
              <input
                type="number"
                value={form.displayOrder}
                onChange={(e) =>
                  setForm({ ...form, displayOrder: Number(e.target.value) })
                }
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
    </div>
  );
}
