import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';

export function AdminLoginPage() {
  const { adminLogin, error, user, loading, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const sessionExpired = !!(location.state as { sessionExpired?: boolean } | null)
    ?.sessionExpired;
  const { t } = useI18n();
  const hasHandledInitialSession = useRef(false);

  useEffect(() => {
    if (loading || hasHandledInitialSession.current) {
      return;
    }
    hasHandledInitialSession.current = true;
    if (user) {
      logout();
    }
  }, [loading, user, logout]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminLogin(email, password);
      navigate('/admin/dashboard', { replace: true });
    } catch {
      // error already set in context
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card auth-card-admin">
        <h1 className="auth-title">Admin sign in</h1>
        <p className="auth-subtitle">Administrators only. Use your admin account.</p>
        {sessionExpired && (
          <div className="form-notice" role="status">
            {t('auth.sessionExpiredNotice')}
          </div>
        )}
        <form onSubmit={handleSubmit} className="form">
          <label className="form-label">
            Email
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label className="form-label">
            Password
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="current-password"
            />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting ? 'Signing in...' : 'Admin sign in'}
          </button>
        </form>
        <p className="auth-footer">
          Customer? <Link to="/login">Sign in to the store</Link>
        </p>
      </div>
    </div>
  );
}
