// Inicio del estilo elegante: la tableta manda; después, la carta, el oficio, los favoritos y cómo llegar.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Category } from '../../types';
import { useHomeData } from '../../hooks/useHomeData';
import { useConfig } from '../../context/ConfigContext';
import type { SequenceFrames } from '../../hooks/useFrameSequence';
import { Cover } from './Cover';
import { FrameStrip, photo, PromoLabel, Tile, TileSkeleton, useOpenText } from './parts';
import { Escena } from './objetos/Escena';
import { objectFor } from './objetos/objetos';
import { assetUrl } from '../../services/api';
import { tr } from '../../lib/format';

const LATTE: SequenceFrames = { desktop: { n: 64, dir: '/media/secuencia/latte/d/' }, mobile: { n: 48, dir: '/media/secuencia/latte/m/' } };

export function Home() {
  const { t } = useTranslation();
  const { settings } = useConfig();
  const { bars, categories, featured, popular, promos, gallery, failed } = useHomeData();
  const favourites = (popular.length >= 3 ? popular : featured ?? []).slice(0, 6);
  const openText = useOpenText();
  const room = gallery[0];
  // La foto elegida en el panel (Marca → Imagen de la historia) manda sobre la mazorca; las que trae la web son del local
  const story = settings.story_poster_url && !settings.story_poster_url.startsWith('/media/') ? settings.story_poster_url : null;

  return (
    <>
      <Cover bars={bars} />

      {failed && <p role="alert" className="caja pt-10 text-rose">{t('errors.network_error')}</p>}
      {categories.length > 0 && <Index categories={categories} />}

      <section className="oficio" aria-labelledby="oficio">
        <FrameStrip frames={LATTE} className="oficio-video" />
        <div className="oficio-texto">
          <h2 id="oficio" className="t2">{[1, 2, 3].map((n) => <span key={n} className="block">{t(`home.latte.line${n}`)}</span>)}</h2>
          <p className="entrada mt-6">{t('home.latte.text')}</p>
          <Link to="/carta" className="boton mt-8">{t('home.latte.cta')}</Link>
        </div>
      </section>

      {(featured === null || favourites.length > 0) && (
        <section className="caja tramo" aria-labelledby="favoritos">
          <h2 id="favoritos" className="t2">{t(popular.length >= 3 ? 'home.popularTitle' : 'home.featuredTitle')}</h2>
          <ul className="piezas favoritos">
            {featured === null ? Array.from({ length: 3 }).map((_, i) => <li key={i}><TileSkeleton /></li>) : favourites.map((p) => <li key={p.id}><Tile product={p} /></li>)}
          </ul>
        </section>
      )}

      {promos.length > 0 && (
        <section className={`caja etiquetas ${promos.length > 1 ? 'lg:grid-cols-2' : ''}`} aria-label={t('home.promoTitle')}>
          {promos.slice(0, 2).map((p) => <PromoLabel key={p.id} promo={p} products={[...(featured ?? []), ...popular]} action={{ to: '/promociones', label: t('home.promoCta') }} />)}
        </section>
      )}

      <section className="caja tramo" aria-labelledby="pasos">
        <h2 id="pasos" className="t2">{t('home.how.title')}</h2>
        <ol className="pasos">
          {(['choose', 'pay', 'pickup'] as const).map((k, i) => (
            <li key={k}>
              <span className="cifra" aria-hidden>{i + 1}</span>
              <div><h3 className="t3">{t(`home.how.${k}.title`)}</h3><p className="mt-2 text-charcoal/90 leading-relaxed">{t(`home.how.${k}.text`)}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="historia-e" aria-labelledby="origen">
        {story ? <img src={assetUrl(story)} alt="" loading="lazy" decoding="async" /> : <Escena ids={['mazorca']} open="bajar" dark />}
        <div>
          <h2 id="origen" className="t2">{t('home.storyTitle')}</h2>
          <p className="entrada mt-5">{t('home.storyText')}</p>
          <Link to="/historia" className="enlace mt-6">{t('home.ctaStory')}</Link>
        </div>
      </section>

      <section className="caja tramo visita-e" aria-labelledby="visita">
        <Link to="/la-cafeteria" className="visita-foto" aria-label={t('nav.cafe')}>
          <img src={room ? assetUrl(room.url) : '/media/gallery/interior-amplio.webp'} alt={room?.alt_text || ''} loading="lazy" decoding="async" />
        </Link>
        <div className="mt-8 lg:mt-10 grid gap-x-10 gap-y-4 md:grid-cols-2">
          <h2 id="visita" className="t2">{t('home.visitTitle')}</h2>
          <div>
            <p className="entrada">{openText}{settings.address && <><br />{settings.address}</>}</p>
            <Link to="/visitanos" className="boton mt-6">{t('home.ctaVisit')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

/** La carta como índice: cada nombre trae su objeto a la mesa. Con el ratón, al pasar por encima; en el celular la mesa se queda
 *  arriba y gira según el nombre que va quedando debajo. También se puede girar con el dedo. */
function Index({ categories }: { categories: Category[] }) {
  const { t, i18n } = useTranslation();
  // own: el cambio vino de girar la mesa con la mano
  const [on, setOn] = useState<{ i: number; own?: boolean }>({ i: 0 });
  const list = useRef<HTMLUListElement>(null);
  const lang = i18n.language;
  const active = categories[on.i] ?? categories[0];

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1023px)');
    let raf = 0;
    let was = 0;
    const read = () => {
      raf = 0;
      const rows = [...(list.current?.children ?? [])];
      const table = list.current?.previousElementSibling;
      if (!table || !narrow.matches) return;
      const edge = table.getBoundingClientRect().bottom + 12;
      const next = rows.findIndex((r) => r.getBoundingClientRect().bottom > edge);
      const i = next < 0 ? rows.length - 1 : next;
      if (i !== was) setOn({ i: was = i });
    };
    const onScroll = () => { raf ||= requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); };
  }, []);

  return (
    <section className="caja tramo indice-e" aria-labelledby="indice">
      <h2 id="indice" className="t2">{t('home.exploreTitle')}</h2>
      <div className="indice-cuerpo">
        <Escena
          className="indice-mesa" ids={categories.map(objectFor)} photos={categories.map((c) => c.image_url ? photo(c.image_url) : undefined)}
          index={on.i} led={!on.own} onTurn={(i) => setOn({ i, own: true })} to={`/carta/${active.slug}`}
        />
        <ul ref={list} className="indice-lista">
          {categories.map((c, i) => (
            <li key={c.id}>
              <Link to={`/carta/${c.slug}`} onMouseEnter={() => setOn({ i })} onFocus={() => setOn({ i })} data-on={i === on.i || undefined}>
                <span className="t3">{tr(c, lang)}</span>
                {!!c.product_count && <span className="cuenta">{t('home.productCount', { count: c.product_count })}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
