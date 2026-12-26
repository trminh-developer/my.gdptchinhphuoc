import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Users,
  UserCheck,
  GitBranch,
  CalendarDays,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

const ACTIVITY_STATUS_LABEL: Record<string, string> = {
  PLANNED: "Dự kiến",
  ONGOING: "Đang diễn ra",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Hủy",
};

export function DashboardPage() {
  const [reports, setReports] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getReports(), api.getActivities(), api.getAuditLogs(6)])
      .then(([rep, acts, logs]) => {
        setReports(rep);
        setActivities(acts.slice(0, 5));
        setAuditLogs(logs.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const overview = reports?.overview || {
    totalDoanSinh: 0,
    totalHuynhTruong: 0,
    totalBranches: 5,
    totalTeams: 20,
    totalVacantPositions: 0,
  };
  const branchStats: any[] = reports?.branchStats || [];
  const totalDoanSinh = overview.totalDoanSinh || 1;

  return (
    <div>
      <PageHeader
        title="Bảng điều khiển"
        description="Tổng quan cơ cấu 5 ngành, 20 đội, nhân sự và hoạt động sinh hoạt của GĐPT Chính Phước."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Tổng Đoàn sinh"
          value={loading ? "..." : overview.totalDoanSinh}
          subtext={`Đang sinh hoạt tại ${overview.totalBranches} ngành`}
          icon={<Users className="w-5 h-5" />}
          accent="navy"
        />
        <StatCard
          label="Huynh trưởng"
          value={loading ? "..." : overview.totalHuynhTruong}
          subtext={`${overview.activeHuynhTruong ?? 0} đang hoạt động`}
          icon={<UserCheck className="w-5 h-5" />}
          accent="gold"
        />
        <StatCard
          label="Cơ cấu tổ chức"
          value={`${overview.totalBranches} / ${overview.totalTeams}`}
          subtext={`${overview.totalBranches} Ngành · ${overview.totalTeams} Đội trực thuộc`}
          icon={<GitBranch className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          label="Vị trí còn Thiếu"
          value={loading ? "..." : overview.totalVacantPositions}
          subtext="Cần bổ nhiệm phụ trách"
          icon={<AlertCircle className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          title="Phân bố Đoàn sinh theo 5 Ngành"
          subtitle="Thống kê quân số và định biên chức vụ từng ngành"
        >
          <div className="space-y-4">
            {branchStats.map((branch) => {
              const pct = Math.round(
                (branch.doanSinhCount / totalDoanSinh) * 100,
              );
              return (
                <div key={branch.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#1E293B]">
                        {branch.name}
                      </span>
                      {branch.vacantPositions > 0 && (
                        <Badge variant="warning">
                          Thiếu {branch.vacantPositions} vị trí
                        </Badge>
                      )}
                    </div>
                    <span className="text-[#64748B] font-medium">
                      {branch.doanSinhCount} Đoàn sinh ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#F2F4F7] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.45, ease: "easeOut" }}
                      className="h-full bg-gradient-to-r from-[#2F6B4F] to-[#3F8764] rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          title="Hoạt động sắp tới"
          subtitle="Lịch sinh hoạt đơn vị & ngành"
        >
          <div className="space-y-3">
            {activities.map((act) => {
              const statusText =
                ACTIVITY_STATUS_LABEL[act.status] || act.status;
              return (
                <div
                  key={act.id}
                  className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F7F9FC] hover:bg-white hover:border-[#CBD5E1] transition-colors duration-150 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#2F6B4F]">
                      {act.code}
                    </span>
                    <Badge
                      variant={
                        act.status === "ONGOING"
                          ? "success"
                          : act.status === "PLANNED"
                            ? "info"
                            : "default"
                      }
                    >
                      {statusText}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-[#1E293B]">
                    {act.title}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>
                      {new Date(act.startTime).toLocaleDateString("vi-VN")} ·{" "}
                      {new Date(act.startTime).toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="mt-6" title="Nhật ký thao tác gần đây">
        <div className="divide-y divide-[#E2E8F0]">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-medium text-[#1E293B]">
                  <span className="font-semibold">
                    {log.user?.fullName || "Hệ thống"}
                  </span>{" "}
                  — {log.action}{" "}
                  <span className="text-[#2F6B4F] font-semibold">
                    {log.entityType}
                  </span>
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {log.details || log.entityId}
                </p>
              </div>
              <span className="text-xs text-[#64748B] shrink-0">
                {new Date(log.createdAt).toLocaleString("vi-VN")}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
