import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import {
  downloadMyDataExport,
  getMfaStatus,
  setupMfa,
  enableMfa,
  disableMfa,
} from '../api/auth';
import { translateApiError } from '../utils/translateApiError';

export function ProfilePage() {
  const { user, updateProfile, deleteAccount } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState(user?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataSuccess, setDataSuccess] = useState<string | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaOtpAuthUrl, setMfaOtpAuthUrl] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaDisablePassword, setMfaDisablePassword] = useState('');
  const [mfaBackupCodes, setMfaBackupCodes] = useState<string[]>([]);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaSuccess, setMfaSuccess] = useState<string | null>(null);
  /** Step-up MFA when changing password (separate from MFA setup `mfaCode`). */
  const [passwordChangeMfa, setPasswordChangeMfa] = useState('');

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    let mounted = true;
    async function loadMfaStatus() {
      if (!user) return;
      setMfaLoading(true);
      try {
        const res = await getMfaStatus();
        if (mounted) setMfaEnabled(res.enabled);
      } catch {
        if (mounted) setMfaEnabled(false);
      } finally {
        if (mounted) setMfaLoading(false);
      }
    }
    void loadMfaStatus();
    return () => {
      mounted = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const st = location.state as { highlightMfa?: boolean } | null;
    if (!st?.highlightMfa) return;
    requestAnimationFrame(() => {
      document.getElementById('mfa-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    navigate(location.pathname, { replace: true, state: {} });
  }, [user, location.pathname, location.state, navigate]);

  if (!user) {
    return (
      <div className="store-layout">
        <div className="empty-state">{t('profile.mustSignIn')}</div>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (newPassword || confirmPassword || currentPassword) {
      if (!currentPassword || !newPassword || !confirmPassword) {
        setFormError(t('profile.fillPasswordFields'));
        return;
      }
      if (newPassword !== confirmPassword) {
        setFormError(t('profile.passwordMismatch'));
        return;
      }
      if (mfaEnabled && !passwordChangeMfa.trim()) {
        setFormError(t('profile.mfaPasswordRequired'));
        return;
      }
    }

    setSaving(true);
    try {
      await updateProfile({
        name: name.trim() !== (user?.name ?? '') ? name.trim() : undefined,
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
        mfaCode: newPassword && mfaEnabled ? passwordChangeMfa.trim() : undefined,
      });
      setFormSuccess(t('profile.success'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordChangeMfa('');
    } catch (err: unknown) {
      setFormError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    setDataError(null);
    setDataSuccess(null);
    setExporting(true);
    try {
      await downloadMyDataExport();
      setDataSuccess(t('profile.exportSuccess'));
    } catch (err: unknown) {
      setDataError(translateApiError(err, t));
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    setDataError(null);
    setDataSuccess(null);
    setDeleting(true);
    try {
      await deleteAccount(deleteEmail.trim());
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setDataError(translateApiError(err, t));
    } finally {
      setDeleting(false);
    }
  }

  async function handleMfaSetup() {
    setMfaError(null);
    setMfaSuccess(null);
    setMfaBusy(true);
    try {
      const res = await setupMfa();
      setMfaSecret(res.secret);
      setMfaOtpAuthUrl(res.otpAuthUrl);
      setMfaCode('');
      setMfaBackupCodes([]);
      setMfaSuccess('MFA setup started. Add this secret to your authenticator app and verify below.');
    } catch (err: unknown) {
      setMfaError(translateApiError(err, t));
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleEnableMfa() {
    setMfaError(null);
    setMfaSuccess(null);
    setMfaBusy(true);
    try {
      const res = await enableMfa(mfaCode);
      setMfaEnabled(true);
      setMfaSecret(null);
      setMfaOtpAuthUrl(null);
      setMfaCode('');
      setMfaDisablePassword('');
      setMfaBackupCodes(res.backupCodes || []);
      setMfaSuccess('MFA enabled. Please sign in again on other devices.');
    } catch (err: unknown) {
      setMfaError(translateApiError(err, t));
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleDisableMfa() {
    setMfaError(null);
    setMfaSuccess(null);
    setMfaBusy(true);
    try {
      await disableMfa(mfaCode, mfaDisablePassword);
      setMfaEnabled(false);
      setMfaCode('');
      setMfaDisablePassword('');
      setMfaBackupCodes([]);
      setMfaSuccess('MFA disabled. Please sign in again on other devices.');
    } catch (err: unknown) {
      setMfaError(translateApiError(err, t));
    } finally {
      setMfaBusy(false);
    }
  }

  return (
    <div className="store-layout">
      <h1 className="page-title">{t('profile.title')}</h1>
      <p className="page-subtitle">{t('profile.subtitle')}</p>

      <section className="page-section">
        <div className="page-card page-card-narrow">
          <form className="form" onSubmit={handleSubmit}>
            <label className="form-label">
              {t('profile.email')}
              <input className="form-input" value={user.email} disabled />
            </label>

            <label className="form-label">
              {t('profile.name')}
              <input
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                required
              />
            </label>

            <fieldset className="form-fieldset">
              <legend>{t('profile.passwordSection')}</legend>
              <label className="form-label">
                {t('profile.currentPassword')}
                <input
                  className="form-input"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <label className="form-label">
                {t('profile.newPassword')}
                <input
                  className="form-input"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  autoComplete="new-password"
                />
              </label>
              <label className="form-label">
                {t('profile.confirmPassword')}
                <input
                  className="form-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  autoComplete="new-password"
                />
              </label>
              {mfaEnabled && (newPassword || currentPassword || confirmPassword) ? (
                <label className="form-label">
                  {t('profile.mfaPasswordLabel')}
                  <input
                    className="form-input"
                    type="text"
                    value={passwordChangeMfa}
                    onChange={(e) => setPasswordChangeMfa(e.target.value)}
                    autoComplete="one-time-code"
                    placeholder="123456 or backup code"
                  />
                </label>
              ) : null}
            </fieldset>

            {formError && <div className="form-error">{formError}</div>}
            {formSuccess && <div className="form-success">{formSuccess}</div>}

            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? t('profile.saving') : t('profile.save')}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="page-section" id="mfa-section">
        <div className="page-card page-card-narrow">
          <h2 className="checkout-section-title">Multi-factor authentication (MFA)</h2>
          <p className="page-subtitle">
            Add an extra security layer with a 6-digit code from an authenticator app.
          </p>
          {mfaError && <div className="form-error">{mfaError}</div>}
          {mfaSuccess && <div className="form-success">{mfaSuccess}</div>}
          {mfaLoading ? (
            <p className="form-hint">Loading MFA status...</p>
          ) : (
            <>
              <p className="form-hint">Current status: {mfaEnabled ? 'Enabled' : 'Disabled'}</p>
              {!mfaEnabled && !mfaSecret && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleMfaSetup()}
                  disabled={mfaBusy}
                >
                  Start MFA setup
                </button>
              )}
              {!mfaEnabled && mfaSecret && (
                <div className="profile-delete-block">
                  <p className="form-hint">
                    Secret key (save this in your authenticator app): <code>{mfaSecret}</code>
                  </p>
                  {mfaOtpAuthUrl && (
                    <p className="form-hint">
                      If your app supports links, use: <code>{mfaOtpAuthUrl}</code>
                    </p>
                  )}
                  <label className="form-label">
                    Verification code
                    <input
                      className="form-input"
                      type="text"
                      value={mfaCode}
                      onChange={(e) =>
                        setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      inputMode="numeric"
                      pattern="\d{6}"
                      autoComplete="one-time-code"
                      placeholder="123456"
                    />
                  </label>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void handleEnableMfa()}
                    disabled={mfaBusy || mfaCode.length !== 6}
                  >
                    Confirm and enable MFA
                  </button>
                </div>
              )}
              {mfaEnabled && (
                <div className="profile-delete-block">
                  {mfaBackupCodes.length > 0 && (
                    <>
                      <p className="form-hint">
                        Backup codes (save them now; each code can be used once):
                      </p>
                      <ul className="form-hint">
                        {mfaBackupCodes.map((backupCode) => (
                          <li key={backupCode}>
                            <code>{backupCode}</code>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <label className="form-label">
                    Current password
                    <input
                      className="form-input"
                      type="password"
                      value={mfaDisablePassword}
                      onChange={(e) => setMfaDisablePassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Your current password"
                    />
                  </label>
                  <label className="form-label">
                    Current authentication code
                    <input
                      className="form-input"
                      type="text"
                      value={mfaCode}
                      onChange={(e) =>
                        setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      inputMode="numeric"
                      pattern="\d{6}"
                      autoComplete="one-time-code"
                      placeholder="123456"
                    />
                  </label>
                  <button
                    type="button"
                    className="secondary-button profile-delete-btn"
                    onClick={() => void handleDisableMfa()}
                    disabled={mfaBusy || mfaCode.length !== 6 || mfaDisablePassword.length < 6}
                  >
                    Disable MFA
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className="page-section">
        <div className="page-card page-card-narrow">
          <h2 className="checkout-section-title">{t('profile.gdprTitle')}</h2>
          <p className="page-subtitle">{t('profile.gdprSubtitle')}</p>
          {dataError && <div className="form-error">{dataError}</div>}
          {dataSuccess && <div className="form-success">{dataSuccess}</div>}
          <div className="form-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => void handleExport()}
              disabled={exporting}
            >
              {exporting ? t('profile.exporting') : t('profile.exportBtn')}
            </button>
          </div>

          {!user.is_admin ? (
            <div className="profile-delete-block">
              <h3 className="profile-delete-heading">{t('profile.deleteTitle')}</h3>
              <p className="legal-disclaimer profile-delete-hint">{t('profile.deleteHint')}</p>
              <label className="form-label">
                {t('profile.deleteConfirmLabel')}
                <input
                  className="form-input"
                  type="email"
                  value={deleteEmail}
                  onChange={(e) => setDeleteEmail(e.target.value)}
                  autoComplete="off"
                  placeholder={user.email}
                />
              </label>
              <button
                type="button"
                className="secondary-button profile-delete-btn"
                onClick={() => void handleDelete()}
                disabled={deleting || deleteEmail.trim().toLowerCase() !== user.email.toLowerCase()}
              >
                {deleting ? t('profile.deleting') : t('profile.deleteBtn')}
              </button>
            </div>
          ) : (
            <p className="form-hint">{t('profile.adminNoDelete')}</p>
          )}
        </div>
      </section>
    </div>
  );
}
