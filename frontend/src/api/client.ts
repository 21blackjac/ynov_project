export interface ApiError {
  message: string;
  errors?: string[];
}

export const API_BASE_URL = import.meta.env.PROD
  ? '/api'
  : import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

/** Access JWT is httpOnly (path /api); do not store in JS. CSRF header required for mutating requests. */
let csrfToken: string | null = null;
let csrfPromise: Promise<void> | null = null;

export function resetCsrfToken() {
  csrfToken = null;
}

/**
 * Fetches CSRF token (double-submit cookie + header value) for POST/PUT/PATCH/DELETE.
 */
export async function ensureCsrfToken(): Promise<void> {
  if (csrfToken) return;
  if (csrfPromise) return csrfPromise;
  csrfPromise = (async () => {
    const res = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) throw new Error('CSRF init failed');
    const data = (await res.json()) as { csrfToken: string };
    csrfToken = data.csrfToken;
  })().finally(() => {
    csrfPromise = null;
  });
  return csrfPromise;
}

/** @deprecated Tokens are httpOnly — kept for gradual migration; always null. */
export function getAuthToken(): string | null {
  return null;
}

/** @deprecated No-op; session uses cookies. */
export function setAuthToken(_token: string | null) {
  /* httpOnly cookie set by server */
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
      if (!text) return true;
      const data = JSON.parse(text) as { ok?: boolean };
      return data.ok === true;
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
    await ensureCsrfToken();
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken && { 'X-CSRF-Token': csrfToken }),
      },
    });
  } catch {
    /* ignore network errors */
  }
  resetCsrfToken();
}

const SESSION_EXPIRED_MSG = 'Invalid or expired token';

async function request<T>(
  path: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    await ensureCsrfToken();
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
    ...(csrfToken && { 'X-CSRF-Token': csrfToken }),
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
      error.message === SESSION_EXPIRED_MSG &&
      !isRetry
    ) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request<T>(path, options, true);
      }
      const wasAdmin = sessionStorage.getItem('auth_was_admin') === '1';
      window.dispatchEvent(
        new CustomEvent('auth:session-expired', {
          detail: { wasAdmin },
        }),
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
