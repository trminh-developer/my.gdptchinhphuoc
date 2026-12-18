import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        showCloseButton
        className="w-full max-w-lg sm:max-w-lg max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden bg-white border border-[#E2E8F0] shadow-xl rounded-xl"
      >
        <DialogHeader className="px-4 py-3 sm:px-5 sm:py-4 border-b border-[#E2E8F0] pr-12 shrink-0">
          <DialogTitle className="text-base font-bold text-[#1E293B] font-display truncate">
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
