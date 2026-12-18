import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { api } from "../../services/api";
import { getSession, setSession } from "../../utils/storage";

const emptyForm = {
  branchId: "",
  code: "",
  name: "",
  displayOrder: 0,
};

export function TeamsPage() {
  const [teams, setTeams] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>(() =>
    getSession("gdpt_teams_branch_filter", "ALL"),
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleBranchFilterChange = (val: string) => {
    setSelectedBranch(val);
    setSession("gdpt_teams_branch_filter", val);
  };

  const loadData = async () => {
    const [t, b] = await Promise.all([api.getTeams(), api.getBranches()]);
    setTeams(t);
    setBranches(b);
    setSelectedIds((prev) =>
      prev.filter((id) => t.some((x: any) => x.id === id)),
    );
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const filtered =
    selectedBranch === "ALL"
      ? teams
      : teams.filter((t) => t.branchId === selectedBranch);

  const openAdd = () => {
    const defaultBranchId =
      selectedBranch !== "ALL" ? selectedBranch : branches[0]?.id || "";
    setEditingId(null);
    setError(null);
    setForm({
      branchId: defaultBranchId,
      code: "",
      name: "",
      displayOrder:
        teams.filter((t) => t.branchId === defaultBranchId).length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (t: any) => {
    setEditingId(t.id);
    setError(null);
    setForm({
      branchId: t.branchId || "",
      code: t.code || "",
      name: t.name || "",
      displayOrder: t.displayOrder ?? 0,
    });
    setModalOpen(true);
  };

  const handleDelete = async (t: any) => {
    if (!window.confirm(`Bạn có chắc muốn xóa Đội "${t.name}"?`)) return;
    try {
      await api.deleteTeam(t.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể xóa đội.");
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allSelected =
    filtered.length > 0 && filtered.every((t) => selectedIds.includes(t.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      const filteredSet = new Set(filtered.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((t) => t.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(`Bạn có chắc muốn xóa ${selectedIds.length} Đội đã chọn?`)
    ) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteTeam(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(`Có ${failed} đội không thể xóa.`);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        ...form,
        displayOrder: Number(form.displayOrder) || 0,
      };
      if (editingId) {
        await api.updateTeam(editingId, payload);
      } else {
        await api.createTeam(payload);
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
        title={`Quản lý Đội (${teams.length} Đội)`}
        description="Mỗi ngành có 4 đội trực thuộc với chức danh phụ trách phù hợp theo ngành (BR02, BR05, BR08)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedBranch}
              onChange={(e) => handleBranchFilterChange(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#2F6B4F]"
            >
              <option value="ALL">Tất cả {branches.length} Ngành</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  Ngành {b.name}
                </option>
              ))}
            </select>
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
              Thêm Đội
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
                <th className="px-4 py-3 font-semibold">Mã Đội</th>
                <th className="px-4 py-3 font-semibold">Tên Đội</th>
                <th className="px-4 py-3 font-semibold">Ngành</th>
                <th className="px-4 py-3 font-semibold">Phụ trách chính</th>
                <th className="px-4 py-3 font-semibold">Phụ trách phó</th>
                <th className="px-4 py-3 font-semibold text-center">
                  Đoàn sinh
                </th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((t) => {
                const leader = t.positionAssignments?.find(
                  (pa: any) => pa.position?.isPrimary,
                );
                const deputy = t.positionAssignments?.find(
                  (pa: any) => !pa.position?.isPrimary,
                );
                return (
                  <tr key={t.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(t.id)}
                        onChange={() => toggleSelect(t.id)}
                        className="rounded border-[#E2E8F0] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                      {t.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#2F6B4F]">
                      {t.name}
                    </td>
                    <td className="px-4 py-3">{t.branch?.name}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#64748B] mr-1.5">
                        {t.branch?.teamLeaderTitle}:
                      </span>
                      {leader ? (
                        <span className="font-medium text-[#1E293B]">
                          {leader.person.fullName}
                        </span>
                      ) : (
                        <Badge variant="warning">Thiếu</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#64748B] mr-1.5">
                        {t.branch?.teamDeputyTitle}:
                      </span>
                      {deputy ? (
                        <span className="font-medium text-[#1E293B]">
                          {deputy.person.fullName}
                        </span>
                      ) : (
                        <Badge variant="warning">Thiếu</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold">
                      {t._count?.currentDoanSinhs ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(t)}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#2F6B4F] hover:bg-slate-100 cursor-pointer"
                          title="Sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(t)}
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
        title={editingId ? "Cập nhật Đội" : "Thêm Đội mới"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Ngành trực thuộc
            </label>
            <select
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            >
              <option value="">-- Chọn ngành --</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  Ngành {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Mã Đội</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="VD: TN_DOI_1"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Tên Đội
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Đội 1"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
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
