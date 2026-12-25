// Nuestro local (/la-cafeteria). El texto y las fotos los administra el gerente: Contenido → La cafetería e
// Imágenes → Instalaciones. La portada es una ilustración propia por capas (components/anime/Tomo.tsx).
import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ImageAsset, Locale, Page } from '../types';
import { getPage, listImages } from '../services/contentService';
import { Markdown } from '../components/Markdown';
import { PageLoading } from '../components/Loading';
import { Lightbox } from '../components/Lightbox';
import { InkStrip, Shelf, Steam, Tomo, TOMO_DIR, TomoHero } from '../components/anime/Tomo';
import { assetUrl } from '../services/api';
import { formatDate } from '../lib/format';

const LAMP = <img src={`${TOMO_DIR}local-lampara.svg`} alt="" draggable={false} />;

export function CafePage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [photo, setPhoto] = useState<number | null>(null);

  useEffect(() => {
    let current = true; // al cambiar de idioma, la respuesta anterior se ignora
    setPage(undefined);
    getPage('facilities', i18n.language as Locale).then((p) => current && setPage(p)).catch(() => current && setPage(null));
    return () => { current = false; };
  }, [i18n.language]);
  useEffect(() => { listImages('facility').then(setImages).catch(() => {}); }, []);

  if (page === undefined) return <Tomo accent="turquesa"><PageLoading /></Tomo>;
  if (page === null) {
    return (
      <Tomo accent="turquesa">
        <div className="section py-24 text-center"><h1 className="text-4xl mb-6">{t('errors.page_not_found')}</h1><Link to="/" className="btn-primary">{t('nav.home')}</Link></div>
      </Tomo>
    );
  }

  return (
    <Tomo accent="turquesa">
      <TomoHero
        title={page.title}
        className="portadilla-local"
        layers={[
          { file: 'local-fondo.svg', prof: 0.36 },
          { file: 'local-pared.svg', prof: 0.16 },
          { file: 'local-mesas.svg', prof: 0.06, children: (
            <>
              <Steam x={30} y={60} w={4} />
              {[14.4, 50.5, 87].map((x, i) => <span key={x} className="lampara80" style={{ left: `${x}%`, animationDelay: `${i * -1.7}s` }}>{LAMP}</span>)}
            </>
          ) },
          { file: 'local-hojas.svg', prof: -0.1 },
        ]}
      />
      <div className="section py-12 md:py-16 grid lg:grid-cols-[1fr_340px] gap-x-14 gap-y-10 items-start">
        <div className="max-w-2xl">
          <Markdown source={page.body} className="prose-origen prosa80" />
          <p className="text-xs text-charcoal/70 mt-8">
            {t('content.updated', { date: formatDate(page.updated_at, i18n.language, { dateStyle: 'long' }), version: page.version })}
            {page.fallback && ` · ${t('content.fallback')}`}
          </p>
        </div>
        <aside className="card p-6">
          <h2 className="text-2xl leading-tight mb-2">{t('content.ctaTitle')}</h2>
          <p className="mb-5">{t('content.ctaText')}</p>
          <Link to="/carta" className="btn-gold w-full">{t('home.ctaMenu')}</Link>
        </aside>
      </div>
      {images.length > 0 && (
        <section className="section" aria-labelledby="fotos-del-local">
          <Shelf id="fotos-del-local" title={t('home.galleryTitle')} />
          <Panels images={images} onOpen={setPhoto} />
          <Lightbox images={images.map((g) => ({ src: assetUrl(g.url) ?? '', alt: g.alt_text || '', illustrative: g.is_illustrative }))} index={photo} onClose={() => setPhoto(null)} />
        </section>
      )}
      <InkStrip words={[page.title, t('nav.cafe')]} />
    </Tomo>
  );
}

/** Las fotos como una página de manga: primero la vista general, a lo ancho; después, de dos en dos con corte en diagonal. */
function Panels({ images, onOpen }: { images: ImageAsset[]; onOpen: (i: number) => void }) {
  const { t } = useTranslation();
  const rows: number[][] = [];
  images.forEach((_, i) => {
    const alone = images.length % 2 === 1 && i === 0;
    const last = rows[rows.length - 1];
    if (!alone && last && last.length === 1 && !(images.length % 2 === 1 && last[0] === 0)) last.push(i); else rows.push([i]);
  });
  return (
    <div className="tira80">
      {rows.map((row, r) => (
        <div key={r} className={`tira80-fila ${row.length === 1 ? 'tira80-ancha' : r % 2 ? 'tira80-izq' : 'tira80-der'}`}>
          {row.map((i) => {
            const img = images[i];
            return (
              <button key={img.id} type="button" onClick={() => onOpen(i)} className="tira80-vineta group" aria-label={t('home.openPhoto', { name: img.alt_text || '' })} style={{ '--i': i } as CSSProperties}>
                <span className="tira80-foto">
                  <img src={assetUrl(img.url)} alt={img.alt_text || ''} loading="lazy" decoding="async" />
                  {img.is_illustrative && <span className="tira80-nota">{t('home.illustrativeShort')}</span>}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
