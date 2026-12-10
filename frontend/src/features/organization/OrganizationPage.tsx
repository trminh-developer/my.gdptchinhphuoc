import React, { useEffect, useState } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { api } from "../../services/api";

export function OrganizationPage() {
  const [org, setOrg] = useState<any>(null);

  useEffect(() => {
    api.getOrganization().then(setOrg).catch(console.error);
  }, []);

  const branches: any[] = org?.branches || [];
  const totalTeams = branches.reduce((acc, b) => acc + (b.teams?.length || 0), 0);
  const giaTruong = org?.positions?.find((p: any) => p.position?.code === "GIA_TRUONG");

  return (
    <div>
      <PageHeader
        title="Sơ đồ tổ chức đơn vị"
        description="Cơ cấu chuẩn GĐPT gồm 1 Đơn vị, 5 Ngành và 20 Đội trực thuộc (40 vị trí phụ trách đội)."
      />

      <Card className="mb-6 bg-[#102A43] text-white border-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#C6A15B] font-semibold">
              Đơn vị cơ sở
            </p>
            <h2 className="text-xl font-bold mt-1 font-display">
              {org?.name || "GĐPT Chính Phước"}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Gia Trưởng:{" "}
              {giaTruong
                ? `${giaTruong.person.fullName}${giaTruong.person.phapDanh ? ` (${giaTruong.person.phapDanh})` : ""}`
                : "Chưa bổ nhiệm"}{" "}
              · {branches.length} Ngành · {totalTeams} Đội
            </p>
          </div>
          <div className="flex gap-3">
            <div className="bg-white/10 px-4 py-2 rounded-lg text-center">
              <p className="text-lg font-bold">{branches.length}</p>
              <p className="text-[11px] text-slate-300">Ngành</p>
            </div>
            <div className="bg-white/10 px-4 py-2 rounded-lg text-center">
              <p className="text-lg font-bold">{totalTeams}</p>
              <p className="text-[11px] text-slate-300">Đội</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {branches.map((branch) => {
          const doanTruong = branch.doanTruong;
          const doanPhos: any[] = branch.doanPhos || [];
          let vacantCount = doanTruong ? 0 : 1;
          for (const t of branch.teams || []) {
            if (!t.leader) vacantCount++;
            if (!t.deputy) vacantCount++;
          }

          return (
            <Card
              key={branch.id}
              title={`Ngành ${branch.name}`}
              subtitle={`${branch.activeDoanSinhCount ?? 0} Đoàn sinh · ${branch.activeHuynhTruongCount ?? 0} Huynh trưởng · ${branch.teams?.length ?? 0} Đội`}
              action={
                vacantCount > 0 ? (
                  <Badge variant="warning">Khuyết {vacantCount}</Badge>
                ) : (
                  <Badge variant="success">Đủ định biên</Badge>
                )
              }
            >
              <div className="space-y-3 text-sm">
                <div className="p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] space-y-1">
                  <div>
                    <p className="text-xs text-[#64748B]">Đoàn trưởng</p>
                    <p className="font-semibold text-[#1E293B]">
                      {doanTruong ? (
                        `${doanTruong.person.fullName}${doanTruong.person.phapDanh ? ` (${doanTruong.person.phapDanh})` : ""}`
                      ) : (
                        <span className="text-amber-600">Chưa bổ nhiệm</span>
                      )}
                    </p>
                  </div>
                  {doanPhos.length > 0 && (
                    <div>
                      <p className="text-xs text-[#64748B]">Đoàn phó</p>
                      <p className="text-xs font-medium text-[#1E293B]">
                        {doanPhos
                          .map(
                            (dp: any) =>
                              `${dp.person.fullName}${dp.person.phapDanh ? ` (${dp.person.phapDanh})` : ""}`,
                          )
                          .join(", ")}
                      </p>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    {branch.teams?.length ?? 0} Đội trực thuộc
                  </p>
                  {(branch.teams || []).map((team: any) => (
                    <div
                      key={team.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1E293B]">{team.name}</p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {branch.teamLeaderTitle}:{" "}
                          {team.leader ? team.leader.person.fullName : "Khuyết"} ·{" "}
                          {branch.teamDeputyTitle}:{" "}
                          {team.deputy ? team.deputy.person.fullName : "Khuyết"}
                        </p>
                      </div>
                      <span className="text-[#64748B] shrink-0 font-medium">
                        {team.activeDoanSinhCount ?? 0} ĐS
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
