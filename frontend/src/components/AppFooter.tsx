import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

export function AppFooter() {
  const { t } = useI18n();

  return (
    <footer className="app-footer" role="contentinfo">
      <div className="app-footer-inner">
        <nav className="app-footer-nav" aria-label="Legal">
          <Link to="/privacy">{t('footer.privacy')}</Link>
          <span className="app-footer-sep" aria-hidden>
            ·
          </span>
          <Link to="/legal">{t('footer.legal')}</Link>
        </nav>
        <p className="app-footer-note">{t('footer.complianceNote')}</p>
      </div>
    </footer>
  );
}
