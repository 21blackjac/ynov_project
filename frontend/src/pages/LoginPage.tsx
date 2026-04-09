import { useState, useEffect } from 'react';
import type { SubmitEvent } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth as useClerkAuth } from '@clerk/react';
import { SignInButton } from '@clerk/react';
// import { useSignIn } from '@clerk/react/legacy';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';
import { API_BASE_URL } from '../api/client';
import { fetchMe, getMfaStatus } from '../api/auth';

/** When true (default), after password/Clerk login, users without MFA are sent to Profile to set it up. Set VITE_PROMPT_MFA_AFTER_LOGIN=false to disable. */
const PROMPT_MFA_AFTER_LOGIN = import.meta.env.VITE_PROMPT_MFA_AFTER_LOGIN !== 'false';

export function LoginPage() {
  const { login, verifyLoginMfa, error, setSessionFromToken } = useAuth();
  const { getToken, isSignedIn } = useClerkAuth();
  // const { signIn, isLoaded } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [clerkSyncError, setClerkSyncError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';
  const sessionExpired = !!(location.state as { sessionExpired?: boolean } | null)
    ?.sessionExpired;
  const { t } = useI18n();

  const CLERK_OAUTH_RETURN_KEY = 'clerk_oauth_return';

  async function goAfterSuccessfulLogin() {
    if (!PROMPT_MFA_AFTER_LOGIN) {
      navigate(from, { replace: true });
      return;
    }
    try {
      const me = await fetchMe();
      if (me.user.is_admin) {
        navigate(from, { replace: true });
        return;
      }
      const s = await getMfaStatus();
      if (!s.enabled) {
        navigate('/profile', { replace: true, state: { highlightMfa: true } });
        return;
      }
    } catch {
      /* ignore — still send user onward */
    }
    navigate(from, { replace: true });
  }

  useEffect(() => {
    if (!isSignedIn) return;
    if (!sessionStorage.getItem(CLERK_OAUTH_RETURN_KEY)) return;
  
    const syncClerkToApp = async () => {
      if (syncing) return;

      setSyncing(true);
      setClerkSyncError(null);
      sessionStorage.removeItem(CLERK_OAUTH_RETURN_KEY);

      try {
        // Session JWT (same as Register) — backend verifyToken() expects this, not a custom JWT template.
        const clerkToken = await getToken();

        if (!clerkToken) {
          setClerkSyncError(t('errors.auth.clerkNoToken'));
          return;
        }

        const base = API_BASE_URL.replace(/\/$/, '');
        const res = await fetch(`${base}/auth/clerk-login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${clerkToken}`,
          },
        });

        const text = await res.text();
        if (!res.ok) {
          console.error('Clerk login failed:', text);
          let msg = text;
          try {
            const j = JSON.parse(text) as { message?: string };
            if (j?.message) msg = j.message;
          } catch {
            /* keep raw */
          }
          setClerkSyncError(translateApiError({ message: msg }, t));
          return;
        }

        const data = JSON.parse(text) as { accessToken: string };
        await setSessionFromToken(data.accessToken);

        await goAfterSuccessfulLogin();
      } catch (err) {
        console.error('Clerk sync error:', err);
        setClerkSyncError(
          err instanceof Error ? err.message : t('errors.auth.clerkSyncFailed'),
        );
      } finally {
        setSyncing(false);
      }
    };
  
    syncClerkToApp();
  
  }, [isSignedIn, getToken]);


  // function handleSocialSignIn(strategy: 'oauth_google' | 'oauth_facebook') {
  //   if (isSignedIn) {
  //     navigate(from, { replace: true });
  //     return;
  //   }
  //   if (!isLoaded || !signIn) return;
  //   const callbackUrl = `${window.location.origin}/login`;
  //   signIn
  //     .authenticateWithRedirect({
  //       strategy,
  //       redirectUrl: callbackUrl,
  //       redirectUrlComplete: from || '/',
  //     })
  //     .catch((err: unknown) => {
  //       console.error('Social sign-in failed', err);
  //     });
  // }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mfaToken) {
        await verifyLoginMfa(mfaToken, mfaCode);
        navigate(from, { replace: true });
        return;
      }
      const challenge = await login(email, password);
      if (challenge?.mfaRequired) {
        setMfaToken(challenge.mfaToken);
        setMfaCode('');
        return;
      }
      await goAfterSuccessfulLogin();
    } catch {
      // error already set in context
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">{t('auth.login.title')}</h1>
        <p className="auth-subtitle">
          {t('auth.login.subtitle')}
        </p>
        {sessionExpired && (
          <div className="form-notice" role="status">
            {t('auth.sessionExpiredNotice')}
          </div>
        )}
        {clerkSyncError && (
          <div className="form-error" role="alert">
            {clerkSyncError}
          </div>
        )}
        <div className="auth-divider">
          <span>{t('auth.continueWith')}</span>
        </div>
        <div className="social-buttons">

  <SignInButton
    mode="redirect"
    forceRedirectUrl={window.location.origin + "/login"}
    fallbackRedirectUrl="/login"
  >
    <button
      type="button"
      className="secondary-button social-button"
      onClick={() =>
        sessionStorage.setItem(CLERK_OAUTH_RETURN_KEY, "1")
      }
    >
      {t('auth.socialSignIn')}
    </button>
  </SignInButton>

</div>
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
              Authentication code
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
          {error && (
            <div className="form-error">
              {translateApiError({ message: error }, t)}
            </div>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting ? t('auth.signingIn') : mfaToken ? 'Verify code' : t('auth.signInSubmit')}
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
              Use another account
            </button>
          )}
        </form>
        <p className="auth-footer">
          <span>
            {t('auth.registerPrompt')}{' '}
            <Link to="/register">{t('nav.register')}</Link>
          </span>
          <br />
          <span>
            {t('auth.forgotPrompt')}{' '}
            <Link to="/forgot-password">{t('auth.resetLink')}</Link>
          </span>
        </p>
      </div>
    </div>
  );
}

