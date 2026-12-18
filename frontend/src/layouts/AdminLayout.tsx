import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, clearAuthSession, getStoredToken, getStoredUser } from "../services/api";
import { canAccessRoute, getDefaultRoute, getRoleLabel } from "../utils/roles";
import {
  LayoutDashboard,
  Network,
  GitBranch,
  UsersRound,
  UserCheck,
  GraduationCap,
  ArrowLeftRight,
  Award,
  CalendarDays,
  ClipboardCheck,
  BarChart3,
  ShieldCheck,
  History,
  UserCircle,
  LogOut,
  Menu,
  X,
  Bell,
  Search,
} from "lucide-react";

const navGroups = [
  {
    title: "Tổng quan",
    items: [{ to: "/", label: "Bảng điều khiển", icon: LayoutDashboard }],
  },
  {
    title: "Cơ cấu & Nhân sự",
    items: [
      { to: "/organization", label: "Sơ đồ tổ chức", icon: Network },
      { to: "/branches", label: "Quản lý Ngành", icon: GitBranch },
      { to: "/teams", label: "Quản lý Đội", icon: UsersRound },
      { to: "/huynh-truong", label: "Huynh trưởng", icon: UserCheck },
      { to: "/doan-sinh", label: "Đoàn sinh", icon: GraduationCap },
      { to: "/transfers", label: "Chuyển ngành / đội", icon: ArrowLeftRight },
      { to: "/positions", label: "Quản lý chức vụ", icon: Award },
    ],
  },
  {
    title: "Sinh hoạt & Thống kê",
    items: [
      { to: "/activities", label: "Hoạt động sinh hoạt", icon: CalendarDays },
      { to: "/attendance", label: "Điểm danh", icon: ClipboardCheck },
      { to: "/reports", label: "Báo cáo & Thống kê", icon: BarChart3 },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      { to: "/profile", label: "Hồ sơ cá nhân", icon: UserCircle },
      { to: "/users", label: "Tài khoản & Phân quyền", icon: ShieldCheck },
      { to: "/audit-log", label: "Nhật ký hệ thống", icon: History },
    ],
  },
];

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();

  useEffect(() => {
    if (!getStoredToken()) {
      const target = `${location.pathname}${location.search}`;
      const loginUrl =
        target && target !== "/"
          ? `/login?redirect=${encodeURIComponent(target)}`
          : "/login";
      navigate(loginUrl, { replace: true });
      return;
    }
    if (user?.role && !canAccessRoute(user.role, location.pathname)) {
      navigate(getDefaultRoute(user.role), { replace: true });
    }
  }, [navigate, location.pathname, location.search, user?.role]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    clearAuthSession();
    navigate("/login");
  };

  const initials = (user?.fullName || "AD")
    .split(" ")
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#102A43] text-white flex flex-col transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/assets/image/Logo%20pagoda.jpg"
              alt="Logo GĐPT Chính Phước"
              className="w-9 h-9 rounded-lg object-cover bg-white shrink-0"
            />
            <div>
              <p className="text-sm font-bold leading-tight font-display">
                GĐPT Chính Phước
              </p>
              <p className="text-[11px] text-slate-300">Quản lý Đoàn sinh</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng menu"
            className="lg:hidden text-slate-300 hover:text-white p-1"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) =>
                canAccessRoute(user?.role, item.to),
              ),
            }))
            .filter((group) => group.items.length > 0)
            .map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-[#183B60] text-white border-l-2 border-[#C6A15B]"
                            : "text-slate-300 hover:bg-white/5 hover:text-white"
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 sm:h-16 bg-white border-b border-[#E2E8F0] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="sm:hidden text-sm font-bold text-[#102A43] truncate font-display">
              GĐPT Chính Phước
            </span>
            <div className="hidden sm:flex items-center gap-2 bg-[#F5F7FA] border border-[#E2E8F0] rounded-lg px-3 py-1.5 w-48 md:w-64 lg:w-72">
              <Search className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                type="text"
                placeholder="Tìm nhanh Huynh trưởng, Đoàn sinh..."
                className="bg-transparent text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none w-full"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button className="relative p-2 rounded-lg text-[#64748B] hover:bg-slate-100">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C6A15B]" />
            </button>
            <div className="h-6 w-px bg-[#E2E8F0]" />
            <button
              type="button"
              onClick={() => navigate("/profile")}
              title="Xem hồ sơ cá nhân"
              className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-[#183B60] text-white text-xs font-semibold flex items-center justify-center">
                {initials}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-[#1E293B]">
                  {user?.fullName || "Quản trị viên"}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {getRoleLabel(user?.role)}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-3 sm:p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
