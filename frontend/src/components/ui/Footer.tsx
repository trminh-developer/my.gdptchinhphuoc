import React from "react";
import { Mail, ExternalLink, MessageCircle } from "lucide-react";

interface FooterProps {
  wide?: boolean;
}

export function Footer({ wide = false }: FooterProps) {
  return (
    <footer className="mt-auto border-t border-[#DCE7E1] bg-white px-4 sm:px-6 py-5">
      <div
        className={`mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          wide ? "max-w-screen-2xl" : "max-w-7xl"
        }`}
      >
        <div className="flex items-center gap-3">
          <img
            src="/assets/image/Logo%20pagoda.jpg"
            alt="Logo GĐPT Chính Phước"
            className="w-8 h-8 rounded-lg object-cover border border-[#DCE7E1] shrink-0"
          />
          <div>
            <p className="text-xs font-semibold text-[#1E293B]">
              © 2026 <span className="text-[#2F6B4F]">GĐPT Chính Phước</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-xs">
          <div className="flex items-start sm:items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#2F6B4F]/10 text-[#2F6B4F] flex items-center justify-center shrink-0">
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#64748B]">
              <span className="font-semibold text-[#1E293B]">Email:</span>
              <a
                href="mailto:chinhphuocgdpt@gmail.com"
                className="hover:text-[#2F6B4F] hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]/40 rounded"
              >
                chinhphuocgdpt@gmail.com
              </a>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <a
                href="mailto:trminhlaptrinhvien@gmail.com"
                className="hover:text-[#2F6B4F] hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]/40 rounded"
              >
                trminhlaptrinhvien@gmail.com
              </a>
            </div>
          </div>

          <div className="flex items-start sm:items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#2F6B4F]/10 text-[#2F6B4F] flex items-center justify-center shrink-0">
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#1E293B]">Liên hệ:</span>
              <a
                href="https://www.facebook.com/profile.php?id=61592605041134"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F8F6] border border-[#DCE7E1] text-[#2F6B4F] font-medium hover:bg-[#2F6B4F] hover:text-white hover:border-[#2F6B4F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]/40"
              >
                <span>GĐPT Chính Phước</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="https://www.facebook.com/TrMinhZz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F8F6] border border-[#DCE7E1] text-[#2F6B4F] font-medium hover:bg-[#2F6B4F] hover:text-white hover:border-[#2F6B4F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]/40"
              >
                <span>Anh Minh ĐP</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
