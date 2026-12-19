import React, { useEffect, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

export function TransferPage() {
  const [doanSinhs, setDoanSinhs] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [histories, setHistories] = useState<any[]>([]);

  const [sourceBranchId, setSourceBranchId] = useState("");
  const [selectedDsId, setSelectedDsId] = useState("");
  const [targetBranchId, setTargetBranchId] = useState("");
  const [targetTeamId, setTargetTeamId] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadData = async () => {
    const [ds, brs, tms, hist] = await Promise.all([
      api.getDoanSinhs(),
      api.getBranches(),
      api.getTeams(),
      api.getMemberships(),
    ]);
    setDoanSinhs(ds);
    setBranches(brs);
    setTeams(tms);
    setHistories(hist);
    if (!selectedDsId && ds.length > 0) {
      const initBranchId = ds[0].currentBranchId || brs[0]?.id || "";
      setSourceBranchId(initBranchId);
      setSelectedDsId(ds[0].id);
      setTargetBranchId(ds[0].currentBranchId);
      const firstTeam =
        tms.find((t: any) => t.branchId === ds[0].currentBranchId)?.id || "";
      setTargetTeamId(firstTeam);
    } else if (!sourceBranchId && brs.length > 0) {
      setSourceBranchId(brs[0].id);
    }
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const filteredDoanSinhs =
    !sourceBranchId || sourceBranchId === "ALL"
      ? doanSinhs
      : doanSinhs.filter((d) => d.currentBranchId === sourceBranchId);
  const currentDs = filteredDoanSinhs.find((d) => d.id === selectedDsId);
  const availableTeams = teams.filter((t) => t.branchId === targetBranchId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDs) return;
    setMessage(null);
    try {
      if (targetBranchId === currentDs.currentBranchId) {
        await api.transferTeam({
          doanSinhId: currentDs.id,
          newTeamId: targetTeamId,
          reason: reason || undefined,
        });
      } else {
        await api.transferBranch({
          doanSinhId: currentDs.id,
          newBranchId: targetBranchId,
          newTeamId: targetTeamId,
          reason: reason || undefined,
        });
      }
      if (
        sourceBranchId &&
        sourceBranchId !== "ALL" &&
        targetBranchId !== sourceBranchId
      ) {
        setSourceBranchId(targetBranchId);
      }
      setReason("");
      setMessage({
        type: "ok",
        text: "Điều chuyển thành công và đã lưu lịch sử!",
      });
      await loadData();
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Điều chuyển thất bại.",
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="Chuyển ngành / Chuyển đội"
        description="Điều chuyển Đoàn sinh bảo toàn toàn bộ lịch sử sinh hoạt cũ (BR12, BR13, BR14)."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Thực hiện điều chuyển"
          subtitle="Chọn Đoàn sinh và đơn vị mới"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {message && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  message.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Ngành hiện tại
                </label>
                <select
                  value={sourceBranchId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    setSourceBranchId(bId);
                    const nextList =
                      bId === "ALL"
                        ? doanSinhs
                        : doanSinhs.filter((d) => d.currentBranchId === bId);
                    const firstDs = nextList[0];
                    if (firstDs) {
                      setSelectedDsId(firstDs.id);
                      setTargetBranchId(firstDs.currentBranchId);
                      const firstTeam =
                        teams.find(
                          (t) => t.branchId === firstDs.currentBranchId,
                        )?.id || "";
                      setTargetTeamId(firstTeam);
                    } else {
                      setSelectedDsId("");
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                >
                  <option value="ALL">Tất cả Ngành</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      Ngành {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Đoàn sinh
                </label>
                <select
                  value={selectedDsId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedDsId(id);
                    const ds = filteredDoanSinhs.find((d) => d.id === id);
                    if (ds) {
                      setTargetBranchId(ds.currentBranchId);
                      const firstTeam =
                        teams.find((t) => t.branchId === ds.currentBranchId)
                          ?.id || "";
                      setTargetTeamId(firstTeam);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  required
                >
                  {filteredDoanSinhs.length === 0 ? (
                    <option value="">-- Không có Đoàn sinh --</option>
                  ) : (
                    filteredDoanSinhs.map((ds) => (
                      <option key={ds.id} value={ds.id}>
                        {ds.code} - {ds.person?.fullName} (
                        {ds.currentTeam?.name || "-"})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Ngành mới
                </label>
                <select
                  value={targetBranchId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    setTargetBranchId(bId);
                    const firstTeam =
                      teams.find((t) => t.branchId === bId)?.id || "";
                    setTargetTeamId(firstTeam);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      Ngành {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Đội mới
                </label>
                <select
                  value={targetTeamId}
                  onChange={(e) => setTargetTeamId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  required
                >
                  {availableTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                Lý do điều chuyển
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ví dụ: Lên ngành theo độ tuổi, cân đối quân số đội..."
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={!currentDs}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Xác nhận điều chuyển
            </button>
          </form>
        </Card>

        <Card
          title="Lịch sử điều chuyển gần đây"
          subtitle="Dữ liệu từ bảng MembershipHistory"
        >
          <div className="divide-y divide-[#E2E8F0] max-h-[420px] overflow-y-auto">
            {histories.slice(0, 15).map((h) => (
              <div
                key={h.id}
                className="py-3 flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">
                    {h.doanSinh?.code} - {h.doanSinh?.person?.fullName}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Ngành {h.branch?.name} · {h.team?.name || "—"} (
                    {h.transferType})
                  </p>
                  {h.reason && (
                    <p className="text-xs text-[#64748B] italic mt-0.5">
                      {h.reason}
                    </p>
                  )}
                </div>
                <Badge variant={h.isCurrent ? "success" : "default"}>
                  {h.isCurrent ? "Hiện tại" : "Lịch sử"}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
