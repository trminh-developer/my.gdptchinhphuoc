import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'gold' | 'green' | 'amber';
}

const accentMap = {
  navy: 'bg-[#183B60]/10 text-[#183B60]',
  gold: 'bg-[#C6A15B]/15 text-[#775A1A]',
  green: 'bg-[#3F7056]/15 text-[#3F7056]',
  amber: 'bg-amber-50 text-amber-700',
};

export function StatCard({ label, value, subtext, icon, accent = 'navy' }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs flex items-start justify-between gap-3 sm:gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] truncate">{label}</p>
        <p className="text-xl sm:text-2xl font-bold text-[#1E293B] mt-1.5 font-display">{value}</p>
        {subtext && <p className="text-xs text-[#64748B] mt-1">{subtext}</p>}
      </div>
      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0 ${accentMap[accent]}`}>
        {icon}
      </div>
    </div>
  );
}
