import { useState, useEffect } from 'react';
import type { SubmitEvent } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth as useClerkAuth } from '@clerk/react';
import { SignInButton } from '@clerk/react';
// import { useSignIn } from '@clerk/react/legacy';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, error, setSessionFromToken } = useAuth();
  const { getToken, isSignedIn } = useClerkAuth();
  // const { signIn, isLoaded } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  const CLERK_OAUTH_RETURN_KEY = 'clerk_oauth_return';

  useEffect(() => {
    if (!isSignedIn) return;
    if (!sessionStorage.getItem(CLERK_OAUTH_RETURN_KEY)) return;
  
    const syncClerkToApp = async () => {
      if (syncing) return;
  
      setSyncing(true);
      sessionStorage.removeItem(CLERK_OAUTH_RETURN_KEY);
  
      try {
        const clerkToken = await getToken({ template: "integrationClerk" });
  
        if (!clerkToken) return;
  
        const res = await fetch(
          `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/auth/clerk-login`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${clerkToken}`,
            },
          }
        );
  
        if (!res.ok) {
          console.error("Clerk login failed:", await res.text());
          return;
        }
  
        const data = await res.json();
        await setSessionFromToken(data.token);
  
        navigate(from, { replace: true });
  
      } catch (err) {
        console.error("Clerk sync error:", err);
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
      await login(email, password);
      navigate(from, { replace: true });
    } catch {
      // error already set in context
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Sign in</h1>
        <p className="auth-subtitle">
          Sign in to your account to shop and manage your profile.
        </p>
        <div className="auth-divider">
          <span>Continue with</span>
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
      Sign in with Google or Facebook
    </button>
  </SignInButton>

</div>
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
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <p className="auth-footer">
          <span>
            Need an account? <Link to="/register">Register</Link>
          </span>
          <br />
          <span>
            Forgot your password? <Link to="/forgot-password">Reset it</Link>
          </span>
        </p>
      </div>
    </div>
  );
}

