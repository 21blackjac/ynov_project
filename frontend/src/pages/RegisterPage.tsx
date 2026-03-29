import { useState, useEffect } from 'react';
import type { SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth as useClerkAuth } from '@clerk/react';
import { useAuth } from '../context/AuthContext';
import { SignUpButton } from '@clerk/react';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';
import { API_BASE_URL } from '../api/client';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

export function RegisterPage() {
  const { register, error, setSessionFromToken } = useAuth();
  const { getToken, isSignedIn } = useClerkAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [passwordStrengthError, setPasswordStrengthError] = useState('');
  const navigate = useNavigate();
  const { t } = useI18n();
  const passwordStrength = evaluatePasswordStrength(password);
  const isPasswordWeak = password.length > 0 && passwordStrength.score < 2;

  const CLERK_OAUTH_RETURN_KEY = 'clerk_oauth_return';

  useEffect(() => {
    const syncClerkToApp = async () => {
      if (!isSignedIn || syncing) return;
      if (!sessionStorage.getItem(CLERK_OAUTH_RETURN_KEY)) return;

      setSyncing(true);
      sessionStorage.removeItem(CLERK_OAUTH_RETURN_KEY);

      try {
        const clerkToken = await getToken();
        if (!clerkToken) {
          setSyncing(false);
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
        if (!res.ok) {
          setSyncing(false);
          return;
        }
        const data = (await res.json()) as { accessToken: string };
        await setSessionFromToken(data.accessToken);
        navigate('/', { replace: true });
      } catch {
        setSyncing(false);
      }
    };
    void syncClerkToApp();
  }, [isSignedIn, getToken]);

  // function handleSocialSignUp(strategy: 'oauth_google' | 'oauth_facebook') {
  //   if (isSignedIn) {
  //     navigate('/', { replace: true });
  //     return;
  //   }
  //   if (!isLoaded || !signUp) return;
  //   const callbackUrl = `${window.location.origin}/sso-callback`;
  //   signUp
  //     .authenticateWithRedirect({
  //       strategy,
  //       redirectUrl: callbackUrl,
  //       redirectUrlComplete: '/',
  //     })
  //     .catch((err: unknown) => {
  //       console.error('Social sign-up failed', err);
  //     });
  // }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (passwordStrength.score < 2) {
      setPasswordStrengthError(t('auth.passwordTooWeak'));
      return;
    }
    setPasswordStrengthError('');
    setSubmitting(true);
    try {
      await register(name, email, password, acceptPrivacy);
      navigate('/login', { replace: true });
    } catch {
      // error already set in context
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">{t('auth.register.title')}</h1>
        <div className="auth-divider">
          <span>{t('auth.continueWith')}</span>
        </div>
        <div className="social-buttons">
  <SignUpButton
    mode="redirect"
    forceRedirectUrl={window.location.origin + "/register"}
    fallbackRedirectUrl="/register"
  >
    <button
      type="button"
      className="secondary-button social-button"
      onClick={() =>
        sessionStorage.setItem(CLERK_OAUTH_RETURN_KEY, "1")
      }
    >
      {t('auth.socialSignUp')}
    </button>
  </SignUpButton>
</div>
        <form onSubmit={handleSubmit} className="form">
          <label className="form-label">
            {t('auth.name')}
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <label className="form-label">
            {t('auth.email')}
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="form-label">
            {t('auth.password')}
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordStrengthError) {
                  setPasswordStrengthError('');
                }
              }}
              required
              minLength={6}
              autoComplete="new-password"
            />
            <PasswordStrengthMeter password={password} />
          </label>
          <label className="form-label form-label-checkbox">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              required
            />
            <span>
              {t('legal.registerConsentPrefix')}{' '}
              <Link to="/privacy"> {t('legal.registerConsentLink')} </Link>
            </span>
          </label>
          {passwordStrengthError && (
            <div className="form-error">
              {passwordStrengthError}
            </div>
          )}
          {error && (
            <div className="form-error">
              {translateApiError({ message: error }, t)}
            </div>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting || isPasswordWeak}
          >
            {submitting ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>
        <p className="auth-footer">
          {t('auth.haveAccount')} <Link to="/login">{t('auth.logInFooter')}</Link>
        </p>
      </div>
    </div>
  );
}

