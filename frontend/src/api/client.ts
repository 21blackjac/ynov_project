import { parseJwtPayload } from '../utils/jwt';

export interface ApiError {
  message: string;
  errors?: string[];
}

export const API_BASE_URL = import.meta.env.PROD
  ? '/api'
  : import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('auth_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
}

const SESSION_EXPIRED_MSG = 'Invalid or expired token';

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
    ...(token && { Authorization: `Bearer ${token}` }),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const error: ApiError = data || { message: 'Request failed' };
    if (res.status === 401 && token && error.message === SESSION_EXPIRED_MSG) {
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

