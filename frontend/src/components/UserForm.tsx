import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '../api/users';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { evaluatePasswordStrength } from '../utils/passwordStrength';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';

export interface UserFormPayload {
  name: string;
  email: string;
  password?: string;
  is_admin: boolean;
}

interface UserFormProps {
  initial?: User | null;
  onSubmit: (payload: UserFormPayload) => Promise<void>;
  onCancel: () => void;
}

export function UserForm({ initial, onSubmit, onCancel }: UserFormProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordStrengthError, setPasswordStrengthError] = useState('');

  const isEdit = !!initial;
  const passwordStrength = evaluatePasswordStrength(password);
  const isPasswordWeak = password.length > 0 && passwordStrength.score < 2;

  useEffect(() => {
    if (initial) {
      setName(initial.name);
      setEmail(initial.email);
      setPassword('');
      setIsAdmin(initial.is_admin);
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setIsAdmin(false);
    }
  }, [initial]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordStrengthError('');
    if (password.length > 0 && passwordStrength.score < 2) {
      setPasswordStrengthError(t('auth.passwordTooWeak'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: UserFormPayload = {
        name,
        email,
        is_admin: isAdmin,
      };
      if (!isEdit || password.trim() !== '') {
        payload.password = password.trim();
      }
      await onSubmit(payload);
    } catch (err: unknown) {
      setError(translateApiError(err, t) || t('admin.userForm.saveFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="form-label">
        {t('admin.userForm.name')}
        <input
          className="form-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        {t('admin.userForm.email')}
        <input
          type="email"
          className="form-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        {t('admin.userForm.password')}
        {isEdit ? ` ${t('admin.userForm.passwordLeaveBlank')}` : ''}
        <input
          type="password"
          className="form-input"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (passwordStrengthError) setPasswordStrengthError('');
          }}
          required={!isEdit}
          minLength={6}
          autoComplete="new-password"
        />
        <PasswordStrengthMeter password={password} />
      </label>
      <label className="form-label form-label-checkbox">
        <input
          type="checkbox"
          checked={isAdmin}
          onChange={(e) => setIsAdmin(e.target.checked)}
        />
        {t('admin.userForm.admin')}
      </label>
      {passwordStrengthError && (
        <div className="form-error">{passwordStrengthError}</div>
      )}
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={onCancel}
          disabled={submitting}
        >
          {t('admin.userForm.cancel')}
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={submitting || isPasswordWeak}
        >
          {submitting
            ? t('admin.userForm.saving')
            : isEdit
              ? t('admin.userForm.updateUser')
              : t('admin.userForm.createUser')}
        </button>
      </div>
    </form>
  );
}
