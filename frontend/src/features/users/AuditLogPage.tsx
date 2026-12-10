import React, { useEffect, useState } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

export function AuditLogPage() {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    api.getAuditLogs(100).then(setLogs).catch(console.error);
  }, []);

  return (
    <div>
      <PageHeader
        title="Nhật ký hệ thống (Audit Log)"
        description="Theo dõi toàn bộ thao tác thay đổi dữ liệu trên hệ thống MySQL."
      />

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F5F7FA] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Thời gian</th>
                <th className="px-4 py-3 font-semibold">Người thực hiện</th>
                <th className="px-4 py-3 font-semibold">Hành động</th>
                <th className="px-4 py-3 font-semibold">Đối tượng</th>
                <th className="px-4 py-3 font-semibold">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((log) => (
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
                  <td className="px-4 py-3 text-xs font-mono text-[#183B60]">
                    {log.entityType} ({log.entityId.slice(0, 8)}...)
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">
                    {log.details || "—"}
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
