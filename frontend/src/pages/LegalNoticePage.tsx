import { useI18n } from '../context/I18nContext';
import { legalNoticeSections, type LocaleKey } from '../content/legalTexts';

export function LegalNoticePage() {
  const { locale, t } = useI18n();
  const loc = (locale === 'fr' ? 'fr' : 'en') as LocaleKey;
  const sections = legalNoticeSections[loc];

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    history.replaceState(null, '', `#${id}`);
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }

  return (
    <div className="store-layout legal-page">
      <header className="legal-hero legal-hero--notice">
        <div className="legal-hero-inner">
          <p className="legal-kicker">Transparence</p>
          <h1 className="page-title legal-title">{t('legal.noticeTitle')}</h1>
          <p className="legal-disclaimer">{t('legal.disclaimer')}</p>
        </div>
      </header>

      <div className="legal-layout">
        <aside className="legal-toc" aria-label="On this page">
          <div className="legal-toc-title">{t('legal.tocTitle')}</div>
          <nav className="legal-toc-links">
            {sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className="legal-toc-link"
                onClick={() => scrollToSection(sec.id)}
              >
                {sec.title}
              </button>
            ))}
          </nav>
        </aside>

        <article className="legal-article">
          {sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="legal-section legal-card" tabIndex={-1}>
              <div className="legal-section-head">
                <h2>{sec.title}</h2>
                <a className="legal-anchor" href={`#${sec.id}`} aria-label={`Link to ${sec.title}`}>
                  #
                </a>
              </div>
              {sec.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
