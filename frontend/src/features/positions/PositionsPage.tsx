import React, { useEffect, useState } from "react";
import { Award, Plus, XCircle } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { api } from "../../services/api";

export function PositionsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [huynhTruongs, setHuynhTruongs] = useState<any[]>([]);
  const [doanSinhs, setDoanSinhs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);

  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "ENDED">("ACTIVE");
  const [modalOpen, setModalOpen] = useState(false);
  const [personId, setPersonId] = useState("");
  const [positionId, setPositionId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (status = statusFilter) => {
    const [asg, pos, hts, dss, brs, tms] = await Promise.all([
      api.getPositionAssignments(status),
      api.getPositions(),
      api.getHuynhTruongs(),
      api.getDoanSinhs(),
      api.getBranches(),
      api.getTeams(),
    ]);
    setAssignments(asg);
    setPositions(pos);
    setHuynhTruongs(hts);
    setDoanSinhs(dss);
    setBranches(brs);
    setTeams(tms);
  };

  useEffect(() => {
    loadData(statusFilter).catch(console.error);
  }, [statusFilter]);

  const selectedPosition = positions.find((p) => p.id === positionId);

  const getFilteredPeople = (pos: any, bId: string, tId: string) => {
    const htOpts = huynhTruongs.map((h) => ({
      personId: h.personId,
      label: `[HT] ${h.code} — ${h.person?.fullName}`,
    }));
    const dsFiltered =
      pos?.scopeType === "TEAM" && tId
        ? doanSinhs.filter((d) => d.currentTeamId === tId)
        : pos?.scopeType !== "UNIT" && bId
          ? doanSinhs.filter((d) => d.currentBranchId === bId)
          : doanSinhs;
    const dsOpts = dsFiltered.map((d) => ({
      personId: d.personId,
      label: `[ĐS] ${d.code} — ${d.person?.fullName}`,
    }));

    if (pos?.targetType === "HUYNH_TRUONG") return htOpts;
    if (pos?.targetType === "DOAN_SINH") return dsOpts;
    return [...htOpts, ...dsOpts];
  };

  const peopleOptions = getFilteredPeople(selectedPosition, branchId, teamId);

  const syncFormForPosition = (nextPosId: string, nextBranchId?: string, nextTeamId?: string) => {
    const pos = positions.find((p) => p.id === nextPosId);
    let bId = nextBranchId !== undefined ? nextBranchId : branchId;
    if (pos?.branchId) {
      bId = pos.branchId;
    } else if (pos && pos.scopeType !== "UNIT" && !bId) {
      bId = branches[0]?.id || "";
    }
    if (pos?.scopeType === "UNIT") {
      bId = "";
    }

    let tId = nextTeamId !== undefined ? nextTeamId : teamId;
    if (pos?.scopeType === "TEAM") {
      const validTeam = teams.some((t) => t.id === tId && t.branchId === bId);
      if (!validTeam) {
        tId = teams.find((t) => t.branchId === bId)?.id || "";
      }
    } else {
      tId = "";
    }

    setPositionId(nextPosId);
    setBranchId(bId);
    setTeamId(tId);

    const opts = getFilteredPeople(pos, bId, tId);
    if (!opts.some((o) => o.personId === personId)) {
      setPersonId(opts[0]?.personId || "");
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPosition) return;
    setError(null);
    try {
      await api.assignPosition({
        personId,
        positionId,
        scopeType: selectedPosition.scopeType,
        branchId: selectedPosition.scopeType !== "UNIT" ? branchId || null : null,
        teamId: selectedPosition.scopeType === "TEAM" ? teamId || null : null,
        startDate,
        note: note || null,
        replaceExisting,
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bổ nhiệm thất bại.");
    }
  };

  const handleEnd = async (id: string) => {
    if (!window.confirm("Kết thúc nhiệm kỳ chức vụ này?")) return;
    try {
      await api.endPositionAssignment(id, {
        endDate: new Date().toISOString().slice(0, 10),
        note: "Kết thúc nhiệm kỳ",
      });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể kết thúc.");
    }
  };

  return (
    <div>
      <PageHeader
        title="Quản lý chức vụ & Bổ nhiệm"
        description="Theo dõi nhiệm kỳ chức vụ đơn vị, ngành và đội (BR06 - BR11)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ACTIVE" | "ENDED")}
              className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
            >
              <option value="ACTIVE">Đang giữ chức</option>
              <option value="ENDED">Lịch sử miễn nhiệm</option>
            </select>
            <button
              onClick={() => {
                setError(null);
                if (positions[0]) {
                  syncFormForPosition(positions[0].id, branches[0]?.id || "", "");
                }
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#183B60] hover:bg-[#102A43] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Bổ nhiệm chức vụ
            </button>
          </div>
        }
      />

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F5F7FA] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Nhân sự</th>
                <th className="px-4 py-3 font-semibold">Chức vụ</th>
                <th className="px-4 py-3 font-semibold">Phạm vi</th>
                <th className="px-4 py-3 font-semibold">Ngày bắt đầu</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {assignments.map((a) => (
                <tr key={a.id} className="hover:bg-[#F7F9FC]">
                  <td className="px-4 py-3 font-semibold text-[#1E293B]">
                    {a.person?.fullName}
                    {a.person?.phapDanh ? ` (${a.person.phapDanh})` : ""}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#183B60]">
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#C6A15B]" />
                      {a.position?.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">
                    {a.scopeType === "UNIT"
                      ? "Toàn đơn vị"
                      : a.scopeType === "BRANCH"
                        ? `Ngành ${a.branch?.name || ""}`
                        : `Ngành ${a.branch?.name || ""} · ${a.team?.name || ""}`}
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">
                    {new Date(a.startDate).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="px-4 py-3">
                    {a.status === "ACTIVE" ? (
                      <Badge variant="success">Đang giữ chức</Badge>
                    ) : (
                      <Badge variant="default">
                        Đã kết thúc{a.endDate ? ` (${new Date(a.endDate).toLocaleDateString("vi-VN")})` : ""}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.status === "ACTIVE" ? (
                      <button
                        onClick={() => handleEnd(a.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Miễn nhiệm
                      </button>
                    ) : (
                      <span className="text-xs text-[#94A3B8]">{a.note || "—"}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Bổ nhiệm chức vụ mới">
        <form onSubmit={handleAssign} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Chức vụ</label>
            <select
              value={positionId}
              onChange={(e) => syncFormForPosition(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            >
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {selectedPosition && selectedPosition.scopeType !== "UNIT" && (
            <div>
              <label className="block text-xs font-semibold mb-1">Ngành</label>
              <select
                value={branchId}
                disabled={Boolean(selectedPosition.branchId)}
                onChange={(e) => syncFormForPosition(positionId, e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-100"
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
          )}
          {selectedPosition && selectedPosition.scopeType === "TEAM" && (
            <div>
              <label className="block text-xs font-semibold mb-1">Đội</label>
              <select
                value={teamId}
                onChange={(e) => syncFormForPosition(positionId, branchId, e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              >
                <option value="">-- Chọn đội --</option>
                {teams
                  .filter((t) => !branchId || t.branchId === branchId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Nhân sự</label>
            <select
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            >
              {peopleOptions.length === 0 && (
                <option value="">Không có nhân sự phù hợp</option>
              )}
              {peopleOptions.map((p) => (
                <option key={p.personId} value={p.personId}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Ngày bắt đầu</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Ghi chú</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#1E293B] cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded border-[#E2E8F0]"
            />
            Tự động miễn nhiệm người đang giữ chức để thay thế (nếu vị trí đã có người)
          </label>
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
              className="px-4 py-2 text-sm font-semibold bg-[#183B60] text-white rounded-lg cursor-pointer"
            >
              Bổ nhiệm
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
