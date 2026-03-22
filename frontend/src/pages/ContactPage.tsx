import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { apiClient } from '../api/client';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';

export function ContactPage() {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!contactConsent) {
      setError(t('legal.contactConsentError'));
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/contact', {
        name,
        email,
        message,
        contactConsent: true,
      });
      setSuccess(t('contact.success'));
      setName('');
      setEmail('');
      setMessage('');
      setContactConsent(false);
    } catch (err: unknown) {
      setError(translateApiError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="store-layout">
      <h1 className="page-title">{t('contact.title')}</h1>
      <p className="page-subtitle">{t('contact.subtitle')}</p>

      <section className="page-section">
        <div className="page-card page-card-narrow">
          <form className="form" onSubmit={handleSubmit}>
            <label className="form-label">
              {t('contact.name')}
              <input
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </label>
            <label className="form-label">
              {t('contact.email')}
              <input
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="form-label">
              {t('contact.message')}
              <textarea
                className="form-input"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={4}
                minLength={10}
              />
            </label>

            <label className="form-label form-label-checkbox">
              <input
                type="checkbox"
                checked={contactConsent}
                onChange={(e) => setContactConsent(e.target.checked)}
                required
              />
              <span>{t('legal.contactConsent')}</span>
            </label>

            {error && <div className="form-error">{error}</div>}
            {success && <div className="form-success">{success}</div>}

            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={submitting}>
                {submitting ? t('contact.sending') : t('contact.send')}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
