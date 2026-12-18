import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Lock, User, AlertCircle } from "lucide-react";
import { api, setAuthSession } from "../../services/api";
import { canAccessRoute, getDefaultRoute } from "../../utils/roles";
import { getLocal, setLocal } from "../../utils/storage";

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState(() =>
    getLocal("gdpt_last_username", "admin"),
  );
  const [password, setPassword] = useState("admin123");
  const [rememberMe, setRememberMe] = useState(() =>
    getLocal("gdpt_remember_me", true),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const cleanUsername = username.trim();
      const res = await api.login(cleanUsername, password);
      setLocal("gdpt_remember_me", rememberMe);
      setLocal("gdpt_last_username", cleanUsername);
      setAuthSession(res.token, res.user, rememberMe);
      const redirectTo = searchParams.get("redirect");
      const redirectPath = redirectTo ? redirectTo.split("?")[0] : "";
      if (
        redirectTo &&
        redirectTo.startsWith("/") &&
        canAccessRoute(res.user?.role, redirectPath)
      ) {
        navigate(redirectTo);
      } else {
        navigate(getDefaultRoute(res.user?.role));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="bg-[#102A43] px-8 py-7 text-center text-white">
          <img
            src="/assets/image/Logo%20pagoda.jpg"
            alt="Logo GĐPT Chính Phước"
            className="w-14 h-14 rounded-xl object-cover mx-auto mb-3 bg-white shadow-sm"
          />
          <h1 className="text-xl font-bold font-display">GĐPT Chính Phước</h1>
          <p className="text-xs text-slate-300 mt-1">
            Hệ thống Quản lý Đoàn sinh
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Tên đăng nhập
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#183B60]"
                placeholder="Nhập tên đăng nhập"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#183B60]"
                placeholder="Nhập mật khẩu"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-[#64748B] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-[#E2E8F0]"
              />
              Ghi nhớ đăng nhập
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#183B60] hover:bg-[#102A43] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập hệ thống"}
          </button>
        </form>
      </div>
    </div>
  );
}
