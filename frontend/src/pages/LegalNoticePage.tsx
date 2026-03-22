import { useI18n } from '../context/I18nContext';
import { legalNoticeSections, type LocaleKey } from '../content/legalTexts';

export function LegalNoticePage() {
  const { locale, t } = useI18n();
  const loc = (locale === 'fr' ? 'fr' : 'en') as LocaleKey;
  const sections = legalNoticeSections[loc];

  return (
    <div className="store-layout legal-page">
      <h1 className="page-title">{t('legal.noticeTitle')}</h1>
      <p className="legal-disclaimer">{t('legal.disclaimer')}</p>
      <article className="legal-article">
        {sections.map((sec) => (
          <section key={sec.id} id={sec.id} className="legal-section" tabIndex={-1}>
            <h2>{sec.title}</h2>
            {sec.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
