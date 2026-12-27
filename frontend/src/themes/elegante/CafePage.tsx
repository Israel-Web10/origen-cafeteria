// Nuestro local (/la-cafeteria). El texto y las fotos los administra el gerente: Contenido → La cafetería e
// Imágenes → Instalaciones. La primera foto abre la página; las demás van debajo del texto.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalPage } from '../../hooks/useLocalPage';
import { useConfig } from '../../context/ConfigContext';
import { Markdown } from '../../components/Markdown';
import { PageLoading } from '../../components/Loading';
import { Lightbox } from '../../components/Lightbox';
import { assetUrl } from '../../services/api';
import { formatDate } from '../../lib/format';
import { useOpenStatus, useOpenText } from './parts';
import { Escena } from './objetos/Escena';

export function CafePage() {
  const { t, i18n } = useTranslation();
  const { settings } = useConfig();
  const { page, images } = useLocalPage();
  const [open, setOpen] = useState<number | null>(null);
  const openText = useOpenText();
  const working = useOpenStatus().open;

  if (page === undefined) return <PageLoading />;
  if (page === null) return <div className="caja tramo"><h1 className="t2 mb-8">{t('errors.page_not_found')}</h1><Link to="/" className="boton">{t('nav.home')}</Link></div>;

  const Shot = ({ i, className = '' }: { i: number; className?: string }) => (
    <button type="button" onClick={() => setOpen(i)} className={`toma ${className}`} aria-label={t('home.openPhoto', { name: images[i].alt_text || '' })}>
      <img src={assetUrl(images[i].url)} alt={images[i].alt_text || ''} loading={i ? 'lazy' : 'eager'} decoding="async" />
      {images[i].is_illustrative && <span>{t('home.illustrativeShort')}</span>}
    </button>
  );

  return (
    <div className="caja">
      <header className="cabeza"><h1 className="t1">{page.title}</h1></header>
      {images.length > 0 && <Shot i={0} className="toma-ancha" />}
      <div className="local-e">
        <div>
          <Markdown source={page.body} className="prosa-e" />
          <p className="mt-10 text-sm text-charcoal/80">
            {t('content.updated', { date: formatDate(page.updated_at, i18n.language, { dateStyle: 'long' }), version: page.version })}
            {page.fallback && ` ${t('content.fallback')}`}
          </p>
        </div>
        <aside>
          {/* Abierto: la taza se sirve. Cerrado: espera boca abajo, como se dejan al terminar el día */}
          <Escena ids={['taza']} open={working ? 1 : 0} from={0} />
          <h2 className="t3">{t('home.visitTitle')}</h2>
          <p className="mt-3 leading-relaxed">{openText}{settings.address && <><br />{settings.address}</>}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link to="/carta" className="boton">{t('home.ctaMenu')}</Link>
            <Link to="/visitanos" className="enlace">{t('home.ctaVisit')}</Link>
          </div>
        </aside>
      </div>
      {images.length > 1 && (
        <section aria-labelledby="fotos-del-local">
          <h2 id="fotos-del-local" className="t2 mb-10">{t('home.galleryTitle')}</h2>
          <div className="tomas">{images.slice(1).map((img, i) => <Shot key={img.id} i={i + 1} />)}</div>
        </section>
      )}
      <Lightbox images={images.map((g) => ({ src: assetUrl(g.url) ?? '', alt: g.alt_text || '', illustrative: g.is_illustrative }))} index={open} onClose={() => setOpen(null)} />
    </div>
  );
}
