import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] tracking-tight">{title}</h1>
        {description && <p className="text-xs sm:text-sm text-[#64748B] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}
