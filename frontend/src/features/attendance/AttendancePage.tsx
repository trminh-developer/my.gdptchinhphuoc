import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Save,
  QrCode,
  Camera,
  Copy,
  Check,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { QrScannerModal } from "../../components/ui/QrScannerModal";
import { Badge } from "../../components/ui/Badge";
import { api, getStoredUser } from "../../services/api";
import { getSession, setSession } from "../../utils/storage";

const STATUS_OPTIONS = [
  { value: "PRESENT", label: "Có mặt" },
  { value: "LATE", label: "Đi trễ" },
  { value: "EXCUSED_ABSENT", label: "Vắng có phép" },
  { value: "UNEXCUSED_ABSENT", label: "Vắng không phép" },
  { value: "UNMARKED", label: "Chưa điểm danh" },
];

const STATUS_BADGE: Record<
  string,
  {
    label: string;
    variant: "success" | "warning" | "danger" | "info" | "default";
  }
> = {
  PRESENT: { label: "Có mặt", variant: "success" },
  LATE: { label: "Đi trễ", variant: "warning" },
  EXCUSED_ABSENT: { label: "Vắng có phép", variant: "info" },
  UNEXCUSED_ABSENT: { label: "Vắng không phép", variant: "danger" },
  UNMARKED: { label: "Chưa điểm danh", variant: "default" },
};

const MANAGER_ROLES = new Set([
  "ADMIN",
  "GIA_TRUONG",
  "BAN_THUONG_VU",
  "DOAN_TRUONG",
  "DOAN_PHO",
]);

export function AttendancePage() {
  const user = getStoredUser();
  const canManage = MANAGER_ROLES.has(user?.role || "");
  const isUnitLevel =
    user?.role === "ADMIN" ||
    user?.role === "GIA_TRUONG" ||
    user?.role === "BAN_THUONG_VU";
  const isDoanSinh = user?.role === "DOAN_SINH";

  const [searchParams, setSearchParams] = useSearchParams();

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
  const [qrBanner, setQrBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // QR generation modal state
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrTtlMinutes, setQrTtlMinutes] = useState<number>(15);
  const [qrGenerating, setQrGenerating] = useState(false);
  const [qrData, setQrData] = useState<{
    token: string;
    activityId: string;
    activityCode: string;
    activityTitle: string;
    expiresAt: string;
    ttlMinutes: number;
  } | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  // Manual QR token/link & camera scanner for Đoàn sinh
  const [manualQrInput, setManualQrInput] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    Promise.all([api.getActivities(), api.getBranches()])
      .then(([acts, brs]) => {
        setActivities(acts);
        setBranches(brs);
        const savedId = getSession("gdpt_att_activity", "");
        const exists = acts.some((a: any) => a.id === savedId);
        if (acts.length === 0) {
          setSelectedActivityId("");
          setSession("gdpt_att_activity", "");
          setRecords([]);
        } else if (!savedId || !exists) {
          setSelectedActivityId(acts[0].id);
          setSession("gdpt_att_activity", acts[0].id);
        }
      })
      .catch(console.error);
  }, []);

  const loadAttendances = (actId: string, branchId?: string) => {
    if (!actId) return;
    api
      .getAttendances(actId, isUnitLevel ? branchId || undefined : undefined)
      .then((res) => setRecords(res.records))
      .catch(console.error);
  };

  useEffect(() => {
    loadAttendances(selectedActivityId, selectedBranchId);
  }, [selectedActivityId, selectedBranchId]);

  const performQrCheckIn = async (rawInput: string) => {
    let token = rawInput.trim();
    if (!token) return;
    try {
      if (token.includes("qr=")) {
        const parsed = new URL(token, window.location.origin);
        token = parsed.searchParams.get("qr") || token;
      }
    } catch {
      // keep raw token
    }

    setCheckingIn(true);
    setQrBanner(null);
    try {
      const res = await api.checkInAttendanceQr(token);
      const statusText = STATUS_BADGE[res.status]?.label || res.status;
      setQrBanner({
        type: "ok",
        text: `Điểm danh thành công (${statusText}): ${res.doanSinhName} — ${res.activityCode} (${res.activityTitle}).`,
      });
      setSelectedActivityId(res.activityId);
      setSession("gdpt_att_activity", res.activityId);
      loadAttendances(res.activityId, selectedBranchId);
      setManualQrInput("");
    } catch (err) {
      setQrBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Điểm danh thất bại.",
      });
    } finally {
      setCheckingIn(false);
    }
  };

  // Auto check-in when arriving via QR scan URL (?qr=...)
  useEffect(() => {
    const qrToken = searchParams.get("qr");
    if (!qrToken) return;
    setSearchParams({}, { replace: true });
    performQrCheckIn(qrToken);
  }, [searchParams]);

  // Live countdown for generated QR
  useEffect(() => {
    if (!qrData?.expiresAt) {
      setSecondsLeft(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(qrData.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [qrData?.expiresAt]);

  const qrCheckInUrl = useMemo(() => {
    if (!qrData?.token) return "";
    return `${window.location.origin}/attendance?qr=${encodeURIComponent(qrData.token)}`;
  }, [qrData?.token]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleGenerateQr = async (ttl = qrTtlMinutes) => {
    if (!selectedActivityId) return;
    setQrGenerating(true);
    setQrError(null);
    setCopied(false);
    try {
      const res = await api.createAttendanceQr({
        activityId: selectedActivityId,
        branchId:
          isUnitLevel && selectedBranchId ? selectedBranchId : undefined,
        ttlMinutes: Math.min(15, Math.max(1, ttl)),
      });
      setQrData(res);
    } catch (err) {
      setQrError(err instanceof Error ? err.message : "Không thể tạo mã QR.");
    } finally {
      setQrGenerating(false);
    }
  };

  const openQrModal = () => {
    setQrModalOpen(true);
    handleGenerateQr(qrTtlMinutes);
  };

  const handleCopyQrLink = async () => {
    if (!qrCheckInUrl) return;
    try {
      await navigator.clipboard.writeText(qrCheckInUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const updateRow = (
    doanSinhId: string,
    patch: { status?: string; reason?: string },
  ) => {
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
      loadAttendances(selectedActivityId, selectedBranchId);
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
        description={
          isDoanSinh
            ? "Xem trạng thái điểm danh cá nhân và quét mã QR để điểm danh."
            : "Ghi nhận chuyên cần Đoàn sinh theo từng hoạt động hoặc tạo mã QR điểm danh (tối đa 15 phút)."
        }
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openQrModal}
                disabled={!selectedActivityId}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#C6A15B] hover:bg-[#b08d4b] disabled:opacity-60 text-[#1E4634] text-sm font-semibold rounded-lg cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Tạo mã QR
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || records.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? "Đang lưu..." : "Lưu điểm danh"}
              </button>
            </div>
          ) : isDoanSinh ? (
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Mở Camera quét QR
            </button>
          ) : undefined
        }
      />

      {savedMsg && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium">
          {savedMsg}
        </div>
      )}

      {qrBanner && (
        <div
          className={`mb-4 p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            qrBanner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {qrBanner.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{qrBanner.text}</span>
        </div>
      )}

      {isDoanSinh && (
        <Card
          className="mb-4"
          title="Điểm danh bằng mã QR"
          subtitle="Quét mã QR từ Huynh trưởng hoặc dán đường dẫn điểm danh"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              performQrCheckIn(manualQrInput);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={manualQrInput}
              onChange={(e) => setManualQrInput(e.target.value)}
              placeholder="Dán link hoặc mã QR điểm danh..."
              className="flex-1 px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#2F6B4F]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#C6A15B] hover:bg-[#b08d4b] text-[#1E4634] text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Quét Camera
              </button>
              <button
                type="submit"
                disabled={checkingIn || !manualQrInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                {checkingIn ? "Đang xác nhận..." : "Xác nhận điểm danh"}
              </button>
            </div>
          </form>
        </Card>
      )}

      {activities.length === 0 && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
          <span>
            Chưa có hoạt động sinh hoạt nào trong hệ thống nên chưa thể tạo mã
            QR hoặc điểm danh.
          </span>
          {canManage && (
            <Link
              to="/activities"
              className="px-3 py-1.5 rounded-lg bg-[#2F6B4F] text-white font-semibold hover:bg-[#1E4634]"
            >
              Tạo hoạt động ngay
            </Link>
          )}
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
            {activities.length === 0 ? (
              <option value="">-- Chưa có hoạt động sinh hoạt --</option>
            ) : (
              activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.title}
                </option>
              ))
            )}
          </select>
          {isUnitLevel && (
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
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F8F6] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã ĐS</th>
                <th className="px-4 py-3 font-semibold">Họ và tên</th>
                <th className="px-4 py-3 font-semibold">Ngành / Đội</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Ghi chú / Lý do</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {records.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-[#64748B]"
                  >
                    Không có dữ liệu điểm danh trong phạm vi của bạn.
                  </td>
                </tr>
              )}
              {records.map((r) => {
                const badge = STATUS_BADGE[r.status] ?? STATUS_BADGE.UNMARKED;
                return (
                  <tr key={r.doanSinhId} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                      {r.doanSinhCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1E293B]">
                      {r.doanSinhName}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {r.branchName} · {r.teamName}
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <select
                          value={r.status}
                          onChange={(e) =>
                            updateRow(r.doanSinhId, { status: e.target.value })
                          }
                          className="px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg bg-white"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <input
                          type="text"
                          value={r.reason || ""}
                          onChange={(e) =>
                            updateRow(r.doanSinhId, { reason: e.target.value })
                          }
                          placeholder="Lý do vắng/trễ..."
                          className="w-full px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg"
                        />
                      ) : (
                        <span className="text-xs text-[#64748B]">
                          {r.reason || "—"}
                        </span>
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
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Mã QR điểm danh Đoàn sinh"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#1E293B]">
              Thời hạn hiệu lực (tối đa 15 phút):
            </label>
            <select
              value={qrTtlMinutes}
              onChange={(e) => {
                const val = Number(e.target.value);
                setQrTtlMinutes(val);
                handleGenerateQr(val);
              }}
              className="px-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg"
            >
              <option value={5}>5 phút</option>
              <option value={10}>10 phút</option>
              <option value={15}>15 phút (Tối đa)</option>
            </select>
          </div>

          {qrError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {qrError}
            </div>
          )}

          {qrData && (
            <div className="flex flex-col items-center text-center gap-3 py-2">
              <div className="p-4 bg-white border border-[#E2E8F0] rounded-xl shadow-xs">
                <QRCodeSVG
                  value={qrCheckInUrl}
                  size={220}
                  level="M"
                  includeMargin
                />
              </div>

              <div>
                <p className="text-sm font-bold text-[#1E293B]">
                  {qrData.activityCode} — {qrData.activityTitle}
                </p>
                <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#C6A15B]" />
                  {secondsLeft > 0 ? (
                    <span className="text-[#2F6B4F]">
                      Hết hạn sau: {formatCountdown(secondsLeft)}
                    </span>
                  ) : (
                    <span className="text-red-600">
                      Mã QR đã hết hạn — hãy tạo mã mới
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-2">
                <button
                  type="button"
                  onClick={handleCopyQrLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Đã sao chép link
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Sao chép link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateQr(qrTtlMinutes)}
                  disabled={qrGenerating}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#2F6B4F] hover:bg-[#1E4634] text-white rounded-lg cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${qrGenerating ? "animate-spin" : ""}`}
                  />
                  Tạo mã mới
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(value) => performQrCheckIn(value)}
        title="Quét mã QR điểm danh"
      />
    </div>
  );
}
