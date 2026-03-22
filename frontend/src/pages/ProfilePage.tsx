import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { downloadMyDataExport } from '../api/auth';
import { translateApiError } from '../utils/translateApiError';

export function ProfilePage() {
  const { user, updateProfile, deleteAccount } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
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

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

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
    }

    setSaving(true);
    try {
      await updateProfile({
        name: name.trim() !== (user?.name ?? '') ? name.trim() : undefined,
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      });
      setFormSuccess(t('profile.success'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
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
