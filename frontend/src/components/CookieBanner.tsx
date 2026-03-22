import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

const STORAGE_KEY = 'cookie_consent_v1';

export function CookieBanner() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  function accept() {
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="cookie-banner" role="dialog" aria-labelledby="cookie-banner-title">
      <div className="cookie-banner-inner">
        <p id="cookie-banner-title" className="cookie-banner-text">
          {t('cookie.bannerText')}{' '}
          <Link to="/privacy#cookies">{t('cookie.learnMore')}</Link>
        </p>
        <button type="button" className="primary-button cookie-banner-btn" onClick={accept}>
          {t('cookie.accept')}
        </button>
      </div>
    </div>
  );
}
