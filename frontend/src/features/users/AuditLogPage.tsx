import React, { useCallback, useEffect, useState } from "react";
import { Calendar, RefreshCw, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

const PAGE_SIZE = 50;

export function AuditLogPage() {
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async (from: string, to: string, targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAuditLogs({
        limit: PAGE_SIZE,
        page: targetPage,
        from: from || undefined,
        to: to || undefined,
      });
      setLogs(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setPage(data.page);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tải nhật ký hệ thống.",
      );
      setLogs([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(fromDate, toDate, page);
  }, [fetchLogs, fromDate, toDate, page]);

  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = total === 0 ? 0 : startIndex + logs.length - 1;

  return (
    <div className="space-y-4">
      <PageHeader title="Nhật ký hệ thống" />

      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="audit-from-date"
                className="block text-xs font-semibold text-[#475569] mb-1"
              >
                Từ ngày
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="audit-from-date"
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  className="pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/25 focus:border-[#2F6B4F]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="audit-to-date"
                className="block text-xs font-semibold text-[#475569] mb-1"
              >
                Đến ngày
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="audit-to-date"
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/25 focus:border-[#2F6B4F]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3">
            <span className="text-xs text-[#64748B]">
              {total === 0 ? (
                <>
                  Hiển thị <strong className="text-[#1E293B]">0</strong> bản ghi
                </>
              ) : (
                <>
                  Hiển thị{" "}
                  <strong className="text-[#1E293B]">
                    {startIndex}–{endIndex}
                  </strong>{" "}
                  / <strong className="text-[#1E293B]">{total.toLocaleString("vi-VN")}</strong> bản ghi
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => fetchLogs(fromDate, toDate, page)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#2F6B4F] text-white hover:bg-[#1E4634] disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </button>
          </div>
        </div>
      </Card>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F8F6] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Thời gian</th>
                <th className="px-4 py-3 font-semibold">Người thực hiện</th>
                <th className="px-4 py-3 font-semibold">Hành động</th>
                <th className="px-4 py-3 font-semibold">Đối tượng</th>
                <th className="px-4 py-3 font-semibold">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    Đang tải nhật ký...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    Không có nhật ký nào trong khoảng thời gian đã chọn.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1E293B]">
                      {log.user?.fullName || "Hệ thống"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="info">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-[#2F6B4F]">
                      {log.entityType} ({log.entityId.slice(0, 8)}...)
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {log.details || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
            <span>
              Trang <strong className="text-[#1E293B]">{page}</strong> /{" "}
              <strong className="text-[#1E293B]">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={loading || page <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F7F9FC] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={loading || page >= totalPages}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F7F9FC] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
