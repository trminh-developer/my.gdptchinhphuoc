import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  CalendarDays,
  MapPin,
  Pencil,
  Trash2,
  UserCheck,
  ClipboardCheck,
} from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { api, getStoredUser } from "../../services/api";
import { setSession } from "../../utils/storage";

const STATUS_LABEL: Record<string, string> = {
  PLANNED: "Dự kiến",
  ONGOING: "Đang diễn ra",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Hủy",
};

const DEFAULT_ACTIVITY_DURATION_MS = 2 * 60 * 60 * 1000;

function formatVnDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatVnTime(
  value: Date | string,
  separator: ":" | "h" = "h",
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}${separator}${mm}`;
}

function parseVnDateAndTime(dateStr: string, timeStr: string): Date | null {
  const dMatch = dateStr.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const tMatch = timeStr.trim().match(/^(\d{1,2})[:hH](\d{2})$/);
  if (!dMatch || !tMatch) return null;

  const day = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const year = Number(dMatch[3]);
  const hour = Number(tMatch[1]);
  const minute = Number(tMatch[2]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function resolveActivityStatus(
  currentStatus: string,
  startTime: Date | string,
  endTime?: Date | string | null,
  nowMs: number = Date.now(),
): string {
  if (currentStatus === "CANCELLED") return "CANCELLED";
  const startMs = new Date(startTime).getTime();
  if (Number.isNaN(startMs)) return currentStatus;
  const parsedEndMs = endTime ? new Date(endTime).getTime() : NaN;
  const effectiveEndMs = Number.isNaN(parsedEndMs)
    ? startMs + DEFAULT_ACTIVITY_DURATION_MS
    : parsedEndMs;

  if (currentStatus === "PLANNED") {
    if (nowMs >= effectiveEndMs) return "COMPLETED";
    if (nowMs >= startMs) return "ONGOING";
    return "PLANNED";
  }

  if (currentStatus === "ONGOING" && nowMs >= effectiveEndMs) {
    return "COMPLETED";
  }

  return currentStatus;
}

const emptyForm = {
  code: "",
  title: "",
  description: "",
  scopeType: "UNIT",
  branchId: "",
  teamId: "",
  picPersonId: "",
  startDate: formatVnDate(new Date()),
  startTime: formatVnTime(new Date(), ":"),
  endDate: "",
  endTime: "",
  location: "Chùa Chính Phước",
  status: "PLANNED",
};

export function ActivitiesPage() {
  const navigate = useNavigate();
  const isDoanSinh = getStoredUser()?.role === "DOAN_SINH";
  const [items, setItems] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [huynhTruongs, setHuynhTruongs] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const [acts, brs, tms, hts] = await Promise.all([
      api.getActivities(),
      api.getBranches(),
      api.getTeams(),
      api.getHuynhTruongs().catch(() => []),
    ]);
    setItems(acts);
    setBranches(brs);
    setTeams(tms);
    setHuynhTruongs(hts);
    setSelectedIds((prev) =>
      prev.filter((id) => acts.some((a: any) => a.id === id)),
    );
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      let changed = false;
      setItems((prev) =>
        prev.map((act) => {
          const nextStatus = resolveActivityStatus(
            act.status,
            act.startTime,
            act.endTime,
            nowMs,
          );
          if (nextStatus !== act.status) {
            changed = true;
            return { ...act, status: nextStatus };
          }
          return act;
        }),
      );
      if (changed) {
        loadData().catch(console.error);
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setError(null);
    const now = new Date();
    setForm({
      ...emptyForm,
      startDate: formatVnDate(now),
      startTime: formatVnTime(now, ":"),
      endDate: "",
      endTime: "",
      code: `HD-${now.getFullYear()}-${String(items.length + 1).padStart(3, "0")}`,
    });
    setModalOpen(true);
  };

  const openEdit = (act: any) => {
    setEditingId(act.id);
    setError(null);
    setForm({
      code: act.code,
      title: act.title,
      description: act.description || "",
      scopeType: act.scopeType,
      branchId: act.branchId || "",
      teamId: act.teamId || "",
      picPersonId: act.picPersonId || "",
      startDate: formatVnDate(act.startTime),
      startTime: formatVnTime(act.startTime, ":"),
      endDate: act.endTime ? formatVnDate(act.endTime) : "",
      endTime: act.endTime ? formatVnTime(act.endTime, ":") : "",
      location: act.location || "",
      status: act.status,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Bạn có chắc muốn xóa hoạt động này?")) return;
    try {
      await api.deleteActivity(id);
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
    items.length > 0 && items.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : items.map((a) => a.id));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa ${selectedIds.length} hoạt động đã chọn?`,
      )
    ) {
      return;
    }
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.deleteActivity(id);
      } catch {
        failed++;
      }
    }
    setSelectedIds([]);
    await loadData();
    if (failed > 0) {
      alert(`Có ${failed} hoạt động không thể xóa.`);
    }
  };

  const computePreviewStatus = (
    status: string,
    startDateStr: string,
    startTimeStr: string,
    endDateStr: string,
    endTimeStr: string,
  ) => {
    const startDt = parseVnDateAndTime(startDateStr, startTimeStr);
    if (!startDt) return status;
    const effectiveEndDateStr = endDateStr.trim() || startDateStr;
    const endDt = endTimeStr.trim()
      ? parseVnDateAndTime(effectiveEndDateStr, endTimeStr)
      : null;
    return resolveActivityStatus(status, startDt, endDt);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const startDt = parseVnDateAndTime(form.startDate, form.startTime);
      if (!startDt) {
        setError("Vui lòng nhập ngày bắt đầu DD/MM/YYYY và giờ 24h");
        return;
      }

      let endDt: Date | null = null;
      if (form.endDate.trim() || form.endTime.trim()) {
        const effectiveEndDate = form.endDate.trim() || form.startDate;
        const effectiveEndTime = form.endTime.trim() || form.startTime;
        endDt = parseVnDateAndTime(effectiveEndDate, effectiveEndTime);
        if (!endDt) {
          setError("Vui lòng nhập ngày kết thúc DD/MM/YYYY và giờ 24h hợp lệ.");
          return;
        }
        if (endDt < startDt) {
          setError("Thời gian kết thúc phải sau thời gian bắt đầu.");
          return;
        }
      }

      const nextStatus = resolveActivityStatus(form.status, startDt, endDt);
      const payload = {
        code: form.code,
        title: form.title,
        description: form.description,
        scopeType: form.scopeType,
        branchId: form.scopeType !== "UNIT" ? form.branchId || null : null,
        teamId: form.scopeType === "TEAM" ? form.teamId || null : null,
        picPersonId: form.picPersonId || null,
        startTime: startDt.toISOString(),
        endTime: endDt ? endDt.toISOString() : null,
        location: form.location,
        status: nextStatus,
      };
      if (editingId) {
        await api.updateActivity(editingId, payload);
      } else {
        await api.createActivity(payload);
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
        title="Hoạt động sinh hoạt"
        description={
          isDoanSinh
            ? "Xem lịch sinh hoạt của đơn vị, ngành và đội."
            : "Quản lý lịch sinh hoạt toàn đơn vị, theo ngành và theo đội."
        }
        actions={
          !isDoanSinh ? (
            <div className="flex flex-wrap items-center gap-2">
              {items.length > 0 && (
                <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#64748B] bg-white border border-[#E2E8F0] rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-[#E2E8F0]"
                  />
                  Chọn tất cả
                </label>
              )}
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
                onClick={openAdd}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2F6B4F] hover:bg-[#1E4634] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm hoạt động
              </button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((act) => (
          <Card
            key={act.id}
            title={act.title}
            subtitle={act.code}
            action={
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    act.status === "ONGOING"
                      ? "success"
                      : act.status === "PLANNED"
                        ? "info"
                        : "default"
                  }
                >
                  {STATUS_LABEL[act.status] || act.status}
                </Badge>
                {!isDoanSinh && (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(act.id)}
                    onChange={() => toggleSelect(act.id)}
                    className="rounded border-[#E2E8F0] cursor-pointer"
                  />
                )}
              </div>
            }
          >
            <div className="space-y-2 text-sm text-[#64748B]">
              {act.description && (
                <p className="text-xs text-[#1E293B]">{act.description}</p>
              )}
              <div className="flex items-center gap-2 text-xs">
                <CalendarDays className="w-4 h-4 text-[#2F6B4F]" />
                <span>
                  {formatVnDate(act.startTime)} ·{" "}
                  {formatVnTime(act.startTime, "h")}
                  {act.endTime
                    ? ` → ${
                        formatVnDate(act.endTime) ===
                        formatVnDate(act.startTime)
                          ? formatVnTime(act.endTime, "h")
                          : `${formatVnDate(act.endTime)} · ${formatVnTime(act.endTime, "h")}`
                      }`
                    : ""}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <MapPin className="w-4 h-4 text-[#2F6B4F]" />
                <span>{act.location || "Chùa Chính Phước"}</span>
              </div>
              {act.picPerson && (
                <div className="flex items-center gap-2 text-xs">
                  <UserCheck className="w-4 h-4 text-[#2F6B4F]" />
                  <span>
                    Phụ trách: {act.picPerson.fullName}
                    {act.picPerson.phapDanh
                      ? ` (${act.picPerson.phapDanh})`
                      : ""}
                  </span>
                </div>
              )}
              <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                <span className="text-xs font-medium text-[#2F6B4F]">
                  {act.scopeType === "UNIT"
                    ? "Toàn đơn vị"
                    : act.scopeType === "TEAM" && act.team?.name
                      ? `${act.branch?.name || ""} · ${act.team.name}`
                      : act.branch?.name
                        ? `Ngành ${act.branch.name}`
                        : act.scopeType}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setSession("gdpt_att_activity", act.id);
                      setSession("gdpt_att_branch", act.branchId || "");
                      navigate("/attendance");
                    }}
                    title={`Điểm danh (${act._count?.attendances ?? 0} đã ghi)`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 text-xs font-medium text-[#2F6B4F] cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {act._count?.attendances ?? 0}
                  </button>
                  {!isDoanSinh && (
                    <>
                      <button
                        onClick={() => openEdit(act)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] hover:text-[#2F6B4F] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(act.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-[#64748B] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Cập nhật hoạt động" : "Tạo hoạt động mới"}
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
                Mã hoạt động
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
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
                <option value="PLANNED">Dự kiến</option>
                <option value="ONGOING">Đang diễn ra</option>
                <option value="COMPLETED">Hoàn thành</option>
                <option value="CANCELLED">Hủy</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Tên hoạt động
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Phạm vi
              </label>
              <select
                value={form.scopeType}
                onChange={(e) => {
                  const scopeType = e.target.value;
                  const nextBranchId =
                    scopeType === "UNIT"
                      ? ""
                      : form.branchId || branches[0]?.id || "";
                  const nextTeamId =
                    scopeType === "TEAM"
                      ? teams.find((t) => t.branchId === nextBranchId)?.id || ""
                      : "";
                  setForm({
                    ...form,
                    scopeType,
                    branchId: nextBranchId,
                    teamId: nextTeamId,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="UNIT">Toàn đơn vị</option>
                <option value="BRANCH">Theo Ngành</option>
                <option value="TEAM">Theo Đội</option>
              </select>
            </div>
            {form.scopeType !== "UNIT" && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Ngành
                </label>
                <select
                  value={form.branchId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    const firstTeam =
                      form.scopeType === "TEAM"
                        ? teams.find((t) => t.branchId === bId)?.id || ""
                        : "";
                    setForm({ ...form, branchId: bId, teamId: firstTeam });
                  }}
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
            )}
            {form.scopeType === "TEAM" && (
              <div>
                <label className="block text-xs font-semibold mb-1">Đội</label>
                <select
                  value={form.teamId}
                  onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  required
                >
                  <option value="">-- Chọn đội --</option>
                  {teams
                    .filter(
                      (t) => !form.branchId || t.branchId === form.branchId,
                    )
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">
                Huynh trưởng phụ trách
              </label>
              <select
                value={form.picPersonId}
                onChange={(e) =>
                  setForm({ ...form, picPersonId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              >
                <option value="">-- Chưa chỉ định --</option>
                {huynhTruongs.map((ht) => (
                  <option key={ht.personId} value={ht.personId}>
                    {ht.code} — {ht.person?.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="text"
                placeholder="DD/MM/YYYY"
                value={form.startDate}
                onChange={(e) => {
                  const startDate = e.target.value;
                  const status = computePreviewStatus(
                    form.status,
                    startDate,
                    form.startTime,
                    form.endDate,
                    form.endTime,
                  );
                  setForm({ ...form, startDate, status });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Giờ bắt đầu
              </label>
              <input
                type="text"
                placeholder="vd: 00:00 hoặc 13:00"
                value={form.startTime}
                onChange={(e) => {
                  const startTime = e.target.value;
                  const status = computePreviewStatus(
                    form.status,
                    form.startDate,
                    startTime,
                    form.endDate,
                    form.endTime,
                  );
                  setForm({ ...form, startTime, status });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Ngày kết thúc
              </label>
              <input
                type="text"
                placeholder="DD/MM/YYYY"
                value={form.endDate}
                onChange={(e) => {
                  const endDate = e.target.value;
                  const status = computePreviewStatus(
                    form.status,
                    form.startDate,
                    form.startTime,
                    endDate,
                    form.endTime,
                  );
                  setForm({ ...form, endDate, status });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Giờ kết thúc
              </label>
              <input
                type="text"
                placeholder="vd: 15:00"
                value={form.endTime}
                onChange={(e) => {
                  const endTime = e.target.value;
                  const status = computePreviewStatus(
                    form.status,
                    form.startDate,
                    form.startTime,
                    form.endDate,
                    endTime,
                  );
                  setForm({ ...form, endTime, status });
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Địa điểm</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Nội dung</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>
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
              Lưu
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
