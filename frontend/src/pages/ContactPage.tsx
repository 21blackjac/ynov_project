import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { apiClient } from '../api/client';
import type { ApiError } from '../api/client';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    setSubmitting(true);
    try {
      await apiClient.post('/contact', {
        name,
        email,
        message,
      });
      setSuccess('Merci pour votre message, nous reviendrons vers vous rapidement.');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err: unknown) {
      const e = err as ApiError;
      const parts = [e?.message, ...(Array.isArray(e?.errors) ? e.errors : [])].filter(
        Boolean,
      ) as string[];
      setError(
        parts.length > 0
          ? parts.join(' ')
          : 'Une erreur est survenue, veuillez réessayer.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="store-layout">
      <h1 className="page-title">Contact</h1>
      <p className="page-subtitle">
        Vous avez un projet ou une question ? Envoyez‑nous un message.
      </p>

      <section className="page-section">
        <div className="page-card page-card-narrow">
          <form className="form" onSubmit={handleSubmit}>
            <label className="form-label">
              Nom
              <input
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </label>
            <label className="form-label">
              E‑mail
              <input
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="form-label">
              Message
              <textarea
                className="form-input"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={4}
                minLength={10}
              />
            </label>

            {error && <div className="form-error">{error}</div>}
            {success && <div className="form-success">{success}</div>}

            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={submitting}>
                {submitting ? 'Envoi…' : 'Envoyer'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

