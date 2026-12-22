import React, { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  api,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  setAuthSession,
  TOKEN_REFRESH_INTERVAL_MS,
} from "../services/api";
import { canAccessRoute, getDefaultRoute, getRoleLabel } from "../utils/roles";
import { getLocal, setLocal } from "../utils/storage";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Footer } from "@/components/ui/Footer";
import { NotificationBell } from "@/components/ui/NotificationBell";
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
  Search,
  PanelLeftClose,
  PanelLeftOpen,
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    getLocal("gdpt_sidebar_collapsed", false),
  );
  const navigate = useNavigate();

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      setLocal("gdpt_sidebar_collapsed", next);
      return next;
    });
  };
  const location = useLocation();
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener("gdpt-user-updated", syncUser);
    return () => window.removeEventListener("gdpt-user-updated", syncUser);
  }, []);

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
    if (!getStoredToken()) return;

    let lastRefreshedAt = Date.now();
    let refreshing = false;

    const doRefresh = async () => {
      if (refreshing || !getStoredToken()) return;
      refreshing = true;
      try {
        const res = await api.refreshToken();
        setAuthSession(res.token, res.user);
        lastRefreshedAt = Date.now();
      } catch {
        // 401 is handled by apiFetch; transient network errors retry on next tick
      } finally {
        refreshing = false;
      }
    };

    const intervalId = window.setInterval(() => {
      doRefresh();
    }, TOKEN_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRefreshedAt >= TOKEN_REFRESH_INTERVAL_MS
      ) {
        doRefresh();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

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
    <div className="min-h-screen bg-[#F4F8F6] flex">
      {/* Mobile backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-40 w-72 ${
          sidebarCollapsed ? "lg:w-[72px]" : "lg:w-72"
        } lg:h-screen shrink-0 bg-[#1E4634] text-white flex flex-col transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div
          className={`h-16 flex items-center border-b border-white/10 shrink-0 transition-all duration-300 ${
            sidebarCollapsed
              ? "px-5 lg:px-0 lg:justify-center group/brand relative"
              : "px-4 justify-between"
          }`}
        >
          <AnimatePresence initial={false}>
            {(!sidebarCollapsed || sidebarOpen) && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}
              >
                <Link
                  to={getDefaultRoute(user?.role)}
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-3 min-w-0 rounded-lg hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
                >
                  <img
                    src="/assets/image/Logo%20pagoda.jpg"
                    alt="Logo GĐPT Chính Phước"
                    className="w-9 h-9 rounded-lg object-cover bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight font-display truncate">
                      My GĐPT Chính Phước
                    </p>
                    <p className="text-[11px] text-slate-300 truncate">
                      Quản lý Đoàn sinh
                    </p>
                  </div>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {sidebarCollapsed && (
            <div className="hidden lg:flex items-center justify-center relative w-10 h-10">
              <img
                src="/assets/image/Logo%20pagoda.jpg"
                alt="Logo GĐPT Chính Phước"
                className="w-9 h-9 rounded-lg object-cover bg-white transition-all duration-200 group-hover/brand:opacity-0 group-hover/brand:scale-90 group-focus-within/brand:opacity-0"
              />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <motion.button
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      aria-label="Mở rộng thanh bên"
                      onClick={toggleSidebarCollapsed}
                      className="absolute inset-0 inline-flex items-center justify-center rounded-lg text-slate-200 bg-white/10 hover:bg-white/15 hover:text-white opacity-0 scale-90 group-hover/brand:opacity-100 group-hover/brand:scale-100 focus-visible:opacity-100 focus-visible:scale-100 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
                    />
                  }
                >
                  <PanelLeftOpen className="w-5 h-5" />
                </TooltipTrigger>
                <TooltipContent side="right">Mở rộng thanh bên</TooltipContent>
              </Tooltip>
            </div>
          )}

          <div
            className={`flex items-center gap-1 shrink-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <motion.button
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    aria-label="Thu gọn thanh bên"
                    onClick={toggleSidebarCollapsed}
                    className="hidden lg:inline-flex items-center justify-center p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
                  />
                }
              >
                <PanelLeftClose className="w-5 h-5" />
              </TooltipTrigger>
              <TooltipContent side="right">Thu gọn thanh bên</TooltipContent>
            </Tooltip>

            <button
              type="button"
              aria-label="Đóng menu"
              className="lg:hidden text-slate-300 hover:text-white p-1"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto sidebar-scroll px-3 py-3 space-y-4">
          {navGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) =>
                canAccessRoute(user?.role, item.to),
              ),
            }))
            .filter((group) => group.items.length > 0)
            .map((group, groupIndex) => (
              <div key={group.title}>
                <p
                  className={`px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 whitespace-nowrap transition-opacity duration-200 ${
                    sidebarCollapsed ? "lg:hidden" : ""
                  }`}
                >
                  {group.title}
                </p>
                {sidebarCollapsed && groupIndex > 0 && (
                  <div className="hidden lg:block border-t border-white/10 my-2" />
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const linkEl = (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === "/"}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `relative group flex items-center gap-3 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] ${
                            sidebarCollapsed
                              ? "lg:justify-center lg:px-0 lg:py-2"
                              : ""
                          } ${
                            isActive
                              ? "text-white"
                              : "text-slate-300 hover:bg-white/5 hover:text-white"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <motion.span
                                layoutId="sidebar-active-indicator"
                                transition={{
                                  type: "spring",
                                  stiffness: 380,
                                  damping: 32,
                                }}
                                className="absolute inset-0 rounded-lg bg-[#2F6B4F] border-l-2 border-[#C6A15B] shadow-xs"
                              />
                            )}
                            <Icon className="w-4 h-4 shrink-0 relative z-10 transition-transform duration-150 group-hover:scale-110" />
                            <span
                              className={`truncate relative z-10 transition-all duration-200 ${
                                sidebarCollapsed
                                  ? "lg:hidden"
                                  : "group-hover:translate-x-0.5"
                              }`}
                            >
                              {item.label}
                            </span>
                          </>
                        )}
                      </NavLink>
                    );

                    if (!sidebarCollapsed) return linkEl;

                    return (
                      <Tooltip key={item.to}>
                        <TooltipTrigger render={<div className="w-full" />}>
                          {linkEl}
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            ))}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-white/10">
          {sidebarCollapsed ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="Đăng xuất"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 lg:px-0 lg:justify-center py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
                  />
                }
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="lg:hidden">Đăng xuất</span>
              </TooltipTrigger>
              <TooltipContent side="right">Đăng xuất</TooltipContent>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 sm:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="sm:hidden text-sm font-bold text-[#1E4634] truncate font-display">
              GĐPT Chính Phước
            </span>
            <div className="hidden sm:flex items-center gap-2 bg-[#F4F8F6] border border-[#E2E8F0] rounded-lg px-3 py-1.5 w-48 md:w-64 lg:w-72">
              <Search className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                type="text"
                placeholder="Tìm nhanh Huynh trưởng, Đoàn sinh..."
                className="bg-transparent text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none w-full"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="h-6 w-px bg-[#E2E8F0]" />
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => navigate("/profile")}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B4F]/40"
                  />
                }
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName || "Avatar"}
                    className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#2F6B4F] text-white text-xs font-semibold flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-[#1E293B]">
                    {user?.fullName || "Quản trị viên"}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {getRoleLabel(user?.role)}
                  </p>
                </div>
              </TooltipTrigger>
              <TooltipContent>Xem hồ sơ cá nhân</TooltipContent>
            </Tooltip>
          </div>
        </header>

        {/* Page Body */}
        <main
          className={`flex-1 p-3 sm:p-4 lg:p-6 w-full mx-auto transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarCollapsed ? "max-w-screen-2xl" : "max-w-7xl"
          }`}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <Outlet />
          </motion.div>
        </main>

        <Footer wide={sidebarCollapsed} />
      </div>
    </div>
  );
}
