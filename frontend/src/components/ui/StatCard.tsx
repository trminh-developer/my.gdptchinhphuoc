import React from 'react';
import { motion } from 'motion/react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'gold' | 'green' | 'amber';
}

const accentMap = {
  navy: 'bg-[#2F6B4F]/10 text-[#2F6B4F] ring-1 ring-[#2F6B4F]/15',
  gold: 'bg-[#C6A15B]/15 text-[#775A1A] ring-1 ring-[#C6A15B]/25',
  green: 'bg-[#3F7056]/15 text-[#3F7056] ring-1 ring-[#3F7056]/20',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
};

export function StatCard({ label, value, subtext, icon, accent = 'navy' }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-[#CBD5E1] transition-all duration-200 flex items-start justify-between gap-3 sm:gap-4"
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] truncate">
          {label}
        </p>
        <p className="text-xl sm:text-2xl font-bold text-[#1E293B] mt-1.5 font-display tabular-nums">
          {value}
        </p>
        {subtext && <p className="text-xs text-[#64748B] mt-1">{subtext}</p>}
      </div>
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accentMap[accent]}`}
      >
        {icon}
      </div>
    </motion.div>
  );
}
