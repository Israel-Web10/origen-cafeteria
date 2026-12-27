// Páginas de contenido editable: preguntas frecuentes y políticas legales. (Nuestro local: CafePage; Nuestra historia: HistoryPage.)
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Locale, Page } from '../types';
import { getPage } from '../services/contentService';
import { Markdown } from '../components/Markdown';
import { SceneBand } from '../components/ImmersiveHero';
import { PageLoading } from '../components/Loading';
import { useConfig } from '../context/ConfigContext';
import { assetUrl } from '../services/api';
import { formatDate } from '../lib/format';

const LEGAL = ['privacy', 'cookies', 'terms', 'refunds', 'order-conditions'];

export function ContentPage({ slug: fixedSlug }: { slug?: string }) {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const slug = fixedSlug || params.slug || '';
  const { settings } = useConfig();
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const legal = LEGAL.includes(slug);

  useEffect(() => {
    let current = true; // al cambiar de página o idioma, las respuestas anteriores se ignoran
    setPage(undefined);
    getPage(slug, i18n.language as Locale).then((p) => current && setPage(p)).catch(() => current && setPage(null));
    return () => { current = false; };
  }, [slug, i18n.language]);

  if (page === undefined) return <PageLoading />;
  if (page === null) {
    return <div className="section py-24 text-center"><h1 className="text-3xl mb-4">{t('errors.page_not_found')}</h1><Link to="/" className="btn-primary">{t('nav.home')}</Link></div>;
  }

  const meta = (
    <p className="text-xs text-charcoal/50 mt-8">
      {t('content.updated', { date: formatDate(page.updated_at, i18n.language, { dateStyle: 'long' }), version: page.version })}
      {page.fallback && ` · ${t('content.fallback')}`}
    </p>
  );

  if (legal) {
    return (
      <div className="section py-12 max-w-3xl">
        <nav className="text-sm mb-6 flex flex-wrap gap-3" aria-label={t('legal.title')}>
          {LEGAL.map((s) => <Link key={s} to={`/legal/${s}`} className={`chip ${s === slug ? 'chip-on' : 'chip-off'}`}>{t(`legal.${s === 'order-conditions' ? 'orderConditions' : s}`)}</Link>)}
        </nav>
        <h1 className="text-4xl mb-6">{page.title}</h1>
        <Markdown source={page.body} />
        {meta}
      </div>
    );
  }

  return (
    <div>
      <SceneBand eyebrow={t(`content.eyebrow.${slug}`, { defaultValue: '' })} title={page.title} image={assetUrl(settings.hero_poster_url)} />
      <div className="section py-14 grid lg:grid-cols-[1fr_380px] gap-12">
        <div className="max-w-2xl">
          <Markdown source={page.body} />
          {meta}
        </div>
        <aside className="space-y-4">
          <div className="card p-5">
            <p className="font-display text-xl mb-2">{t('content.ctaTitle')}</p>
            <p className="text-sm text-charcoal/60 mb-4">{t('content.ctaText')}</p>
            <Link to="/carta" className="btn-gold w-full">{t('home.ctaMenu')}</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
