import { useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { resetPassword } from '../api/auth';

function useQueryToken() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  return params.get('token') || '';
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const initialToken = useQueryToken();

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      setSubmitting(false);
      return;
    }

    try {
      const res = await resetPassword(token, password);
      setMessage(res.message);
      setTimeout(() => {
        navigate('/login');
      }, 1500);
    } catch (err: unknown) {
      const m =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Reset failed';
      setError(m);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Reset your password</h1>
        <p className="auth-subtitle">
          Choose a new password for your account.
        </p>
        <form className="form" onSubmit={handleSubmit}>
          {!initialToken && (
            <label className="form-label">
              Reset token
              <input
                className="form-input"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </label>
          )}
          <label className="form-label">
            New password
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </label>
          <label className="form-label">
            Confirm new password
            <input
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </label>
          {error && <div className="form-error">{error}</div>}
          {message && <div className="form-success">{message}</div>}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting ? 'Resetting...' : 'Reset password'}
          </button>
        </form>
        <p className="auth-footer">
          Remembered your password? <Link to="/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}

