// Nuestro local (/la-cafeteria). El texto y las fotos los administra el gerente: Contenido → La cafetería e Imágenes → Instalaciones.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Markdown } from '../../components/Markdown';
import { SceneBand } from '../../components/ImmersiveHero';
import { PageLoading } from '../../components/Loading';
import { useLocalPage } from '../../hooks/useLocalPage';
import { formatDate } from '../../lib/format';
import { PhotoStrip } from './PhotoStrip';

export function CafePage() {
  const { t, i18n } = useTranslation();
  const { page, images } = useLocalPage();

  if (page === undefined) return <PageLoading />;
  if (page === null) {
    return <div className="section py-24 text-center"><h1 className="text-3xl mb-4">{t('errors.page_not_found')}</h1><Link to="/" className="btn-primary">{t('nav.home')}</Link></div>;
  }

  return (
    <div className="original">
      <SceneBand eyebrow={t('content.eyebrow.facilities')} title={page.title} image="/media/video/cafeteria-poster.webp" video="/media/video/cafeteria.mp4" />
      <div className="section py-14 grid lg:grid-cols-[1fr_380px] gap-12">
        <div className="max-w-2xl">
          <Markdown source={page.body} />
          <p className="text-xs text-charcoal/70 mt-8">
            {t('content.updated', { date: formatDate(page.updated_at, i18n.language, { dateStyle: 'long' }), version: page.version })}
            {page.fallback && ` · ${t('content.fallback')}`}
          </p>
        </div>
        <aside>
          <div className="card p-5">
            <p className="font-display text-xl mb-2">{t('content.ctaTitle')}</p>
            <p className="text-sm text-charcoal/70 mb-4">{t('content.ctaText')}</p>
            <Link to="/carta" className="btn-gold w-full">{t('home.ctaMenu')}</Link>
          </div>
        </aside>
      </div>
      {images.length > 0 && <section className="section pb-10" aria-label={t('home.galleryTitle')}><PhotoStrip images={images} /></section>}
    </div>
  );
}
