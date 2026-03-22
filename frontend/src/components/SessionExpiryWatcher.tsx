import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthToken } from '../api/client';
import { getJwtExpiresAtMs } from '../utils/jwt';

/**
 * Logs out when the JWT reaches its expiry (matches server session length).
 * Also reacts to API 401 "Invalid or expired token" via `auth:session-expired` event.
 */
export function SessionExpiryWatcher() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    function onSessionExpired(ev: Event) {
      const e = ev as CustomEvent<{ wasAdmin?: boolean }>;
      const wasAdmin = !!e.detail?.wasAdmin;
      logout();
      navigate(
        wasAdmin ? '/admin/login' : '/login',
        { replace: true, state: { sessionExpired: true } },
      );
    }
    window.addEventListener('auth:session-expired', onSessionExpired);
    return () => window.removeEventListener('auth:session-expired', onSessionExpired);
  }, [logout, navigate]);

  useEffect(() => {
    if (!user) return;
    const token = getAuthToken();
    if (!token) return;
    const expMs = getJwtExpiresAtMs(token);
    if (!expMs) return;
    const delay = Math.max(0, expMs - Date.now() + 250);
    const id = window.setTimeout(() => {
      logout();
      navigate(
        user.is_admin ? '/admin/login' : '/login',
        { replace: true, state: { sessionExpired: true } },
      );
    }, delay);
    return () => window.clearTimeout(id);
  }, [user, logout, navigate]);

  return null;
}
