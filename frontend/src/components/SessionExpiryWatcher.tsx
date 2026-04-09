import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { refreshAccessToken } from '../api/client';

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Periodically refreshes the session (access JWT is httpOnly; refresh uses httpOnly cookie).
 * Reacts to API 401 via `auth:session-expired`.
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
    const id = window.setInterval(() => {
      void (async () => {
        const ok = await refreshAccessToken();
        if (!ok) {
          const wasAdmin = sessionStorage.getItem('auth_was_admin') === '1';
          logout();
          navigate(
            wasAdmin ? '/admin/login' : '/login',
            { replace: true, state: { sessionExpired: true } },
          );
        }
      })();
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [user, logout, navigate]);

  return null;
}
