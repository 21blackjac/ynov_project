import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '../api/users';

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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = !!initial;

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
      const message = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Failed to save user';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="form-label">
        Name
        <input
          className="form-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        Email
        <input
          type="email"
          className="form-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        Password {isEdit && '(leave blank to keep current)'}
        <input
          type="password"
          className="form-input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={!isEdit}
          minLength={6}
        />
      </label>
      <label className="form-label form-label-checkbox">
        <input
          type="checkbox"
          checked={isAdmin}
          onChange={(e) => setIsAdmin(e.target.checked)}
        />
        Admin
      </label>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={submitting}
        >
          {submitting ? 'Saving...' : isEdit ? 'Update user' : 'Create user'}
        </button>
      </div>
    </form>
  );
}
