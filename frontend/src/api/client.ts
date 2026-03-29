import { parseJwtPayload } from '../utils/jwt';

export interface ApiError {
  message: string;
  errors?: string[];
}

export const API_BASE_URL = import.meta.env.PROD
  ? '/api'
  : import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

/** Access JWT kept in memory (not localStorage) to reduce XSS token theft. Refresh uses httpOnly cookie. */
let accessTokenMemory: string | null = null;

export function getAuthToken(): string | null {
  return accessTokenMemory;
}

export function setAuthToken(token: string | null) {
  accessTokenMemory = token;
}

let refreshInFlight: Promise<boolean> | null = null;

export async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const text = await res.text();
      if (!res.ok) return false;
      const data = text ? (JSON.parse(text) as { accessToken?: string }) : null;
      if (data?.accessToken) {
        setAuthToken(data.accessToken);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function logoutApi(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    /* ignore network errors */
  }
  setAuthToken(null);
}

const SESSION_EXPIRED_MSG = 'Invalid or expired token';

async function request<T>(
  path: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
    ...(token && { Authorization: `Bearer ${token}` }),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const error: ApiError = data || { message: 'Request failed' };
    if (
      res.status === 401 &&
      token &&
      error.message === SESSION_EXPIRED_MSG &&
      !isRetry
    ) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request<T>(path, options, true);
      }
      const payload = parseJwtPayload(token);
      const wasAdmin = !!payload?.is_admin;
      setAuthToken(null);
      window.dispatchEvent(
        new CustomEvent('auth:session-expired', { detail: { wasAdmin } }),
      );
    }
    throw error;
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string) =>
    request<T>(path, {
      method: 'GET',
    }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body != null ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body != null ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) =>
    request<T>(path, {
      method: 'DELETE',
    }),
};
