import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { api } from "../../services/api";
import { getSession, setSession } from "../../utils/storage";

const STATUS_OPTIONS = [
  { value: "PRESENT", label: "Có mặt" },
  { value: "LATE", label: "Đi trễ" },
  { value: "EXCUSED_ABSENT", label: "Vắng có phép" },
  { value: "UNEXCUSED_ABSENT", label: "Vắng không phép" },
  { value: "UNMARKED", label: "Chưa điểm danh" },
];

export function AttendancePage() {
  const [activities, setActivities] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState(() =>
    getSession("gdpt_att_activity", ""),
  );
  const [selectedBranchId, setSelectedBranchId] = useState(() =>
    getSession("gdpt_att_branch", ""),
  );
  const [records, setRecords] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getActivities(), api.getBranches()])
      .then(([acts, brs]) => {
        setActivities(acts);
        setBranches(brs);
        const savedId = getSession("gdpt_att_activity", "");
        const exists = acts.some((a: any) => a.id === savedId);
        if (acts.length > 0 && (!savedId || !exists)) {
          setSelectedActivityId(acts[0].id);
          setSession("gdpt_att_activity", acts[0].id);
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedActivityId) return;
    api
      .getAttendances(selectedActivityId, selectedBranchId || undefined)
      .then((res) => setRecords(res.records))
      .catch(console.error);
  }, [selectedActivityId, selectedBranchId]);

  const updateRow = (doanSinhId: string, patch: { status?: string; reason?: string }) => {
    setRecords((prev) =>
      prev.map((r) => (r.doanSinhId === doanSinhId ? { ...r, ...patch } : r)),
    );
  };

  const handleSave = async () => {
    if (!selectedActivityId || records.length === 0) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await api.markAttendance(
        selectedActivityId,
        records.map((r) => ({
          doanSinhId: r.doanSinhId,
          status: r.status,
          reason: r.reason || undefined,
        })),
      );
      const refreshed = await api.getAttendances(
        selectedActivityId,
        selectedBranchId || undefined,
      );
      setRecords(refreshed.records);
      setSavedMsg("Đã lưu bảng điểm danh vào MySQL!");
      setTimeout(() => setSavedMsg(null), 3000);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu điểm danh thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Điểm danh sinh hoạt"
        description="Ghi nhận chuyên cần Đoàn sinh theo từng hoạt động và lưu lịch sử thay đổi."
        actions={
          <button
            onClick={handleSave}
            disabled={saving || records.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#183B60] hover:bg-[#102A43] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Đang lưu..." : "Lưu điểm danh"}
          </button>
        }
      />

      {savedMsg && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium">
          {savedMsg}
        </div>
      )}

      <Card>
        <div className="mb-4 flex flex-col sm:flex-row gap-3">
          <select
            value={selectedActivityId}
            onChange={(e) => {
              setSelectedActivityId(e.target.value);
              setSession("gdpt_att_activity", e.target.value);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg flex-1"
          >
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} — {a.title}
              </option>
            ))}
          </select>
          <select
            value={selectedBranchId}
            onChange={(e) => {
              setSelectedBranchId(e.target.value);
              setSession("gdpt_att_branch", e.target.value);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg"
          >
            <option value="">Tất cả Ngành</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Ngành {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F5F7FA] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã ĐS</th>
                <th className="px-4 py-3 font-semibold">Họ và tên</th>
                <th className="px-4 py-3 font-semibold">Ngành / Đội</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Ghi chú / Lý do</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {records.map((r) => (
                <tr key={r.doanSinhId} className="hover:bg-[#F7F9FC]">
                  <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                    {r.doanSinhCode}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#1E293B]">{r.doanSinhName}</td>
                  <td className="px-4 py-3 text-[#64748B]">
                    {r.branchName} · {r.teamName}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={r.status}
                      onChange={(e) => updateRow(r.doanSinhId, { status: e.target.value })}
                      className="px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg bg-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={r.reason || ""}
                      onChange={(e) => updateRow(r.doanSinhId, { reason: e.target.value })}
                      placeholder="Lý do vắng/trễ..."
                      className="w-full px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
