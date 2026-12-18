import React, { useEffect, useState } from "react";
import { Users, UserCheck, CalendarCheck, AlertCircle } from "lucide-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

export function ReportsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getReports().then(setData).catch(console.error);
  }, []);

  const overview = data?.overview || {
    totalDoanSinh: 0,
    totalHuynhTruong: 0,
    overallAttendanceRate: 0,
    totalVacantPositions: 0,
  };
  const branchStats: any[] = data?.branchStats || [];

  return (
    <div>
      <PageHeader title="Báo cáo & Thống kê" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Tổng Đoàn sinh"
          value={overview.totalDoanSinh}
          subtext={`${overview.activeDoanSinh ?? 0} đang sinh hoạt`}
          icon={<Users className="w-5 h-5" />}
          accent="navy"
        />
        <StatCard
          label="Huynh trưởng"
          value={overview.totalHuynhTruong}
          subtext={`${overview.activeHuynhTruong ?? 0} đang hoạt động`}
          icon={<UserCheck className="w-5 h-5" />}
          accent="gold"
        />
        <StatCard
          label="Tỷ lệ chuyên cần"
          value={`${overview.overallAttendanceRate}%`}
          subtext={`${overview.totalActivities ?? 0} hoạt động`}
          icon={<CalendarCheck className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          label="Vị trí còn Thiếu"
          value={overview.totalVacantPositions}
          subtext="Đoàn trưởng / Đội trưởng / Đội phó"
          icon={<AlertCircle className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <Card title="Thống kê chi tiết theo Ngành">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F8F6] text-[#64748B] text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Ngành</th>
                <th className="px-4 py-3 font-semibold text-center">Số Đội</th>
                <th className="px-4 py-3 font-semibold text-center">
                  Đoàn sinh
                </th>
                <th className="px-4 py-3 font-semibold text-center">
                  Huynh trưởng
                </th>
                <th className="px-4 py-3 font-semibold text-center">
                  Chuyên cần
                </th>
                <th className="px-4 py-3 font-semibold">Định biên</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {branchStats.map((b) => (
                <tr key={b.id} className="hover:bg-[#F7F9FC]">
                  <td className="px-4 py-3 font-semibold text-[#2F6B4F]">
                    {b.name}
                  </td>
                  <td className="px-4 py-3 text-center">{b.teamCount}</td>
                  <td className="px-4 py-3 text-center font-semibold">
                    {b.doanSinhCount}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {b.huynhTruongCount}
                  </td>
                  <td className="px-4 py-3 text-center font-medium">
                    {b.attendanceRate}%
                  </td>
                  <td className="px-4 py-3">
                    {b.vacantPositions > 0 ? (
                      <Badge variant="warning">Thiếu {b.vacantPositions}</Badge>
                    ) : (
                      <Badge variant="success">Đủ định biên</Badge>
                    )}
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
