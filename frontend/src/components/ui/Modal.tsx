import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50">
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-lg w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <h3 className="text-base font-bold text-[#1E293B] font-display truncate">{title}</h3>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
