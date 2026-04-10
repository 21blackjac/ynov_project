import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';

export function AdminLoginPage() {
  const { adminLogin, verifyAdminLoginMfa, error, user, loading, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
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
      if (mfaToken) {
        await verifyAdminLoginMfa(mfaToken, mfaCode);
      } else {
        const challenge = await adminLogin(email, password);
        if (challenge?.mfaRequired) {
          setMfaToken(challenge.mfaToken);
          setMfaCode('');
          return;
        }
      }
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
        <h1 className="auth-title">{t('admin.login.title')}</h1>
        <p className="auth-subtitle">{t('admin.login.subtitle')}</p>
        {sessionExpired && (
          <div className="form-notice" role="status">
            {t('auth.sessionExpiredNotice')}
          </div>
        )}
        <form onSubmit={handleSubmit} className="form">
          <label className="form-label">
            {t('auth.email')}
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={!!mfaToken}
              autoComplete="email"
            />
          </label>
          <label className="form-label">
            {t('auth.password')}
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              disabled={!!mfaToken}
              autoComplete="current-password"
            />
          </label>
          {mfaToken && (
            <label className="form-label">
              {t('admin.login.mfaCode')}
              <input
                type="text"
                className="form-input"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                pattern="\d{6}"
                required
                autoComplete="one-time-code"
                placeholder="123456"
              />
            </label>
          )}
          {error && <div className="form-error">{error}</div>}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting
              ? t('admin.login.signingIn')
              : mfaToken
                ? t('admin.login.verifyCode')
                : t('admin.login.title')}
          </button>
          {mfaToken && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setMfaToken(null);
                setMfaCode('');
              }}
              disabled={submitting}
            >
              {t('admin.login.useAnotherAccount')}
            </button>
          )}
        </form>
        <p className="auth-footer">
          {t('admin.login.customerPrompt')}{' '}
          <Link to="/login">{t('admin.login.customerSignIn')}</Link>
        </p>
      </div>
    </div>
  );
}
