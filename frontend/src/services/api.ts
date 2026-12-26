const API_BASE = import.meta.env.VITE_API_URL || '';

const TOKEN_KEY = 'gdpt_access_token';
const USER_KEY = 'gdpt_user';
export const TOKEN_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

export interface AuthUserInfo {
  id: string;
  username: string;
  fullName: string;
  avatarUrl?: string | null;
  role: string;
  branchId: string | null;
  teamId: string | null;
  personId: string | null;
}

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUserInfo | null {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUserInfo;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: AuthUserInfo) {
  clearAuthSession();
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function updateStoredUser(partial: Partial<AuthUserInfo>) {
  const current = getStoredUser();
  if (!current) return;
  const updated = { ...current, ...partial };
  if (sessionStorage.getItem(TOKEN_KEY)) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('gdpt-user-updated'));
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new Error(
      'Không thể kết nối tới máy chủ API. Kiểm tra backend (localhost:3001) hoặc kết nối mạng.',
    );
  }

  const text = await res.text();
  let json: {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string; hint?: string };
  } = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = {};
    }
  }

  if (res.status === 401) {
    clearAuthSession();
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error(json?.error?.message || 'Phiên đăng nhập hết hạn.');
  }

  if (!res.ok || json.success === false) {
    const msg = json?.error?.message;
    const hint = json?.error?.hint;
    if (msg) {
      throw new Error(hint ? `${msg} (${hint})` : msg);
    }
    if (res.status >= 500) {
      throw new Error(
        `Lỗi máy chủ/proxy (${res.status}). Kiểm tra backend (localhost:3001) và trạng thái DB (npm run db:status).`,
      );
    }
    throw new Error(`Lỗi API (${res.status})`);
  }

  return json.data as T;
}

export const api = {
  login: (username: string, password: string) =>
    apiFetch<{ token: string; user: AuthUserInfo }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  refreshToken: () =>
    apiFetch<{ token: string; user: AuthUserInfo }>('/api/v1/auth/refresh', {
      method: 'POST',
    }),
  logout: () => apiFetch('/api/v1/auth/logout', { method: 'POST' }),
  me: () => apiFetch<any>('/api/v1/auth/me'),
  updateProfile: (data: {
    fullName?: string;
    avatarUrl?: string | null;
    phapDanh?: string | null;
    dateOfBirth?: string | null;
    gender?: 'MALE' | 'FEMALE' | 'OTHER';
    phone?: string | null;
    email?: string | null;
    address?: string | null;
  }) =>
    apiFetch<any>('/api/v1/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ changed: boolean; message: string }>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getOrganization: () => apiFetch<any>('/api/v1/organizations'),
  getBranches: () => apiFetch<any[]>('/api/v1/branches'),
  createBranch: (data: any) =>
    apiFetch<any>('/api/v1/branches', { method: 'POST', body: JSON.stringify(data) }),
  updateBranch: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/branches/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteBranch: (id: string) =>
    apiFetch<any>(`/api/v1/branches/${id}`, { method: 'DELETE' }),
  getTeams: (branchId?: string) =>
    apiFetch<any[]>(branchId ? `/api/v1/teams?branchId=${encodeURIComponent(branchId)}` : '/api/v1/teams'),
  createTeam: (data: any) =>
    apiFetch<any>('/api/v1/teams', { method: 'POST', body: JSON.stringify(data) }),
  updateTeam: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/teams/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTeam: (id: string) =>
    apiFetch<any>(`/api/v1/teams/${id}`, { method: 'DELETE' }),

  getHuynhTruongs: (params?: { search?: string; branchId?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.branchId) qs.set('branchId', params.branchId);
    if (params?.status) qs.set('status', params.status);
    const q = qs.toString();
    return apiFetch<any[]>(`/api/v1/huynh-truongs${q ? `?${q}` : ''}`);
  },
  createHuynhTruong: (data: any) =>
    apiFetch<any>('/api/v1/huynh-truongs', { method: 'POST', body: JSON.stringify(data) }),
  updateHuynhTruong: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/huynh-truongs/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteHuynhTruong: (id: string) =>
    apiFetch<any>(`/api/v1/huynh-truongs/${id}`, { method: 'DELETE' }),

  getDoanSinhs: (params?: { search?: string; branchId?: string; teamId?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.branchId) qs.set('branchId', params.branchId);
    if (params?.teamId) qs.set('teamId', params.teamId);
    if (params?.status) qs.set('status', params.status);
    const q = qs.toString();
    return apiFetch<any[]>(`/api/v1/doan-sinhs${q ? `?${q}` : ''}`);
  },
  createDoanSinh: (data: any) =>
    apiFetch<any>('/api/v1/doan-sinhs', { method: 'POST', body: JSON.stringify(data) }),
  updateDoanSinh: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/doan-sinhs/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteDoanSinh: (id: string) =>
    apiFetch<any>(`/api/v1/doan-sinhs/${id}`, { method: 'DELETE' }),

  getMemberships: (params?: { doanSinhId?: string; branchId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.doanSinhId) qs.set('doanSinhId', params.doanSinhId);
    if (params?.branchId) qs.set('branchId', params.branchId);
    const q = qs.toString();
    return apiFetch<any[]>(`/api/v1/memberships${q ? `?${q}` : ''}`);
  },
  transferTeam: (data: { doanSinhId: string; newTeamId: string; transferDate?: string; reason?: string }) =>
    apiFetch<any>('/api/v1/memberships/transfer-team', { method: 'POST', body: JSON.stringify(data) }),
  transferBranch: (data: { doanSinhId: string; newBranchId: string; newTeamId: string; transferDate?: string; reason?: string }) =>
    apiFetch<any>('/api/v1/memberships/transfer-branch', { method: 'POST', body: JSON.stringify(data) }),

  getPositions: () => apiFetch<any[]>('/api/v1/positions'),
  getPositionAssignments: (status = 'ACTIVE') =>
    apiFetch<any[]>(`/api/v1/positions/assignments?status=${status}`),
  assignPosition: (data: any) =>
    apiFetch<any>('/api/v1/positions/assignments', { method: 'POST', body: JSON.stringify(data) }),
  endPositionAssignment: (id: string, data: { endDate: string; note?: string }) =>
    apiFetch<any>(`/api/v1/positions/assignments/${id}/end`, { method: 'POST', body: JSON.stringify(data) }),

  getActivities: () => apiFetch<any[]>('/api/v1/activities'),
  createActivity: (data: any) =>
    apiFetch<any>('/api/v1/activities', { method: 'POST', body: JSON.stringify(data) }),
  updateActivity: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/activities/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteActivity: (id: string) =>
    apiFetch<any>(`/api/v1/activities/${id}`, { method: 'DELETE' }),

  getAttendances: (activityId: string, branchId?: string) => {
    const qs = new URLSearchParams({ activityId });
    if (branchId) qs.set('branchId', branchId);
    return apiFetch<{ activity: any; records: any[] }>(`/api/v1/attendances?${qs.toString()}`);
  },
  markAttendance: (activityId: string, records: { doanSinhId: string; status: string; reason?: string }[]) =>
    apiFetch<{ activity: any; records: any[] }>('/api/v1/attendances', {
      method: 'POST',
      body: JSON.stringify({ activityId, records }),
    }),
  createAttendanceQr: (data: { activityId: string; branchId?: string; ttlMinutes?: number }) =>
    apiFetch<{
      token: string;
      activityId: string;
      activityCode: string;
      activityTitle: string;
      branchId: string | null;
      ttlMinutes: number;
      expiresAt: string;
    }>('/api/v1/attendances/qr', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  checkInAttendanceQr: (token: string) =>
    apiFetch<{
      activityId: string;
      activityCode: string;
      activityTitle: string;
      doanSinhId: string;
      doanSinhName: string;
      status: string;
    }>('/api/v1/attendances/qr/checkin', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  getUsers: () => apiFetch<any[]>('/api/v1/users'),
  createUser: (data: any) =>
    apiFetch<any>('/api/v1/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: string, data: any) =>
    apiFetch<any>(`/api/v1/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteUser: (id: string) =>
    apiFetch<any>(`/api/v1/users/${id}`, { method: 'DELETE' }),
  removeUserAvatar: (id: string, reason: string) =>
    apiFetch<{ id: string; username: string; fullName: string; avatarUrl: null }>(
      `/api/v1/users/${id}/avatar`,
      { method: 'DELETE', body: JSON.stringify({ reason }) },
    ),
  resetUserPassword: (id: string) =>
    apiFetch<{ reset: boolean; message: string }>(`/api/v1/users/${id}/reset-password`, { method: 'POST' }),

  getAuditLogs: (
    params: number | { limit?: number; page?: number; date?: string; from?: string; to?: string; action?: string } = 50,
  ) => {
    const opts = typeof params === 'number' ? { limit: params } : params;
    const qs = new URLSearchParams();
    if (opts.limit) qs.set('limit', String(opts.limit));
    if (opts.page) qs.set('page', String(opts.page));
    if (opts.date) qs.set('date', opts.date);
    if (opts.from) qs.set('from', opts.from);
    if (opts.to) qs.set('to', opts.to);
    if (opts.action) qs.set('action', opts.action);
    return apiFetch<{
      items: any[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/v1/audit-logs?${qs.toString()}`);
  },
  getReports: () => apiFetch<any>('/api/v1/reports'),

  getNotifications: (limit = 20, unreadOnly = false) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (unreadOnly) qs.set('unreadOnly', 'true');
    return apiFetch<{
      items: Array<{
        id: string;
        type: 'ACTIVITY_CREATED' | 'ACTIVITY_UPDATED' | 'SYSTEM';
        title: string;
        message: string;
        link: string | null;
        entityId: string | null;
        isRead: boolean;
        readAt: string | null;
        createdAt: string;
      }>;
      unreadCount: number;
    }>(`/api/v1/notifications?${qs.toString()}`);
  },
  markNotificationRead: (id: string) =>
    apiFetch<any>(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    apiFetch<{ updatedCount: number }>('/api/v1/notifications/read-all', { method: 'POST' }),
};
