// Portada del inicio con dirección de arte de anime de los 80: cielo, nubes, ciudad y barra de la cafetería dibujados
// en cel shading (contorno negro y dos tonos planos), cada uno en su capa. Al bajar, GSAP ScrollTrigger mueve cada
// capa a distinta velocidad (animeScroll.ts) y el ratón las separa un poco hacia los lados; en pantallas táctiles
// se mecen solas con CSS (.entra), que no gasta procesador.
// Las láminas son ilustraciones propias: frontend/public/media/anime/ (ver docs/RECURSOS-Y-LICENCIAS.md).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion';
import type { Product } from '../../types';
import { useConfig, useCalmMotion } from '../../context/ConfigContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { isTouchDevice, useAmbientParallax } from '../../lib/ambientMotion';
import { flyToCart } from '../../lib/flyToCart';
import { assetUrl } from '../../services/api';
import { tr } from '../../lib/format';
import { ProductQuickView } from '../../components/ProductCard';
import { GlitchTitle } from './GlitchTitle';

const DIR = '/media/anime/';
/** De atrás hacia adelante. prof: cuánto se queda atrás al desplazar (0 = va con la página; negativo = la adelanta). side: vaivén lateral en px. */
const LAYERS = [
  { id: 'nubes', file: 'nubes.svg', prof: 0.44, side: 7 },
  { id: 'lejos', file: 'ciudad-lejos.svg', prof: 0.31, side: 13 },
  { id: 'cerca', file: 'ciudad-cerca.svg', prof: 0.17, side: 24 },
] as const;

/** "Chocolate de verdad. Café de origen." → dos renglones; sin punto intermedio, se parte por la mitad. */
function twoLines(text: string): string[] {
  const m = text.trim().match(/^(.+?[.!?…])\s+(.+)$/);
  if (m) return [m[1], m[2]];
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return [text];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

function Lamina({ id, file, side, px, className = '', children }: { id: string; file: string; side: number; px: MotionValue<number>; className?: string; children?: React.ReactNode }) {
  const x = useSpring(useTransform(px, [-1, 1], [side, -side]), { stiffness: 50, damping: 20 });
  return (
    <div className="entra" style={{ '--lado': `${side * 0.55}px` } as React.CSSProperties}>
      <motion.div className={`lamina lamina-${id} ${className}`} style={{ x }}>
        <img src={DIR + file} alt="" decoding="async" draggable={false} />
        {children}
      </motion.div>
    </div>
  );
}

export function AnimeHero({ offer, next }: { offer?: Product; next: string }) {
  const { t, i18n } = useTranslation();
  const { settings, loading } = useConfig();
  const calm = useCalmMotion();
  const ref = useRef<HTMLElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const [touch] = useState(isTouchDevice);
  useAmbientParallax(px, py, !calm && !touch, ref);

  // GSAP y Lenis se descargan aparte, y solo si hay movimiento
  useEffect(() => {
    if (calm || !ref.current) return;
    const hero = ref.current;
    let stop: (() => void) | undefined;
    let gone = false;
    import('./animeScroll').then((m) => { if (!gone) stop = m.startAnimeScroll(hero); }).catch(() => { /* sin parallax: la portada se ve igual */ });
    return () => { gone = true; stop?.(); };
  }, [calm]);

  const lang = i18n.language;
  const title = settings[`hero_title_${lang}`] || settings.hero_title_es || t('home.heroTitle');
  const subtitle = settings[`hero_subtitle_${lang}`] || settings.hero_subtitle_es || '';
  const lines = twoLines(title);
  // El tamaño de la letra depende del renglón más largo: un título más largo escrito desde el panel también cabe
  const longest = Math.max(...lines.map((l) => l.length), 12);

  return (
    <section ref={ref} className="portada80" aria-label={t('home.heroLabel')}>
      <div className="capa" data-prof="0.6"><img src={`${DIR}cielo.svg`} alt="" className="cielo80" {...{ fetchpriority: 'high' }} draggable={false} /></div>
      <div className="capa trazos80" data-prof="0.52" aria-hidden="true"><i /><i /><i /><i /></div>
      {LAYERS.map((l) => (
        <div key={l.id} className="capa" data-prof={l.prof}><Lamina id={l.id} file={l.file} side={l.side} px={px} /></div>
      ))}

      <div className="portada80-texto section">
        <div data-prof="0.1" className="relative z-[4]">
          <p className="ep-linea"><span className="ep-chapa">EP.01</span><span>{settings.slogan || t('home.eyebrow')}</span></p>
          <GlitchTitle text={title} lines={lines} style={{ ['--largo' as string]: longest, ['--total' as string]: title.length }} />
        </div>
        <div data-prof="0.04" className="relative z-[6] max-w-xl">
          {/* Mientras llegan los datos se guarda su sitio, para que los botones no salten */}
          {(subtitle || loading) && <p className="portada80-bajada" style={subtitle ? undefined : { visibility: 'hidden' }}>{subtitle || '…'}</p>}
          <div className="flex flex-wrap gap-3 mt-5">
            <Link to="/carta" className="btn-primary">{t('home.ctaMenu')} <span aria-hidden>→</span></Link>
            <a href={next} className="btn-glass">{t('home.scroll')} <span aria-hidden>↓</span></a>
          </div>
        </div>
        {offer && <Offer product={offer} />}
      </div>

      <div className="capa z-[5]" data-prof="-0.09">
        <Lamina id="barra" file="barra.svg" side={40} px={px}>
          {!calm && <><Vapor x={60.62} y={53.6} /><Vapor x={81.1} y={55.6} small /><Vapor x={19.75} y={55.6} small /></>}
        </Lamina>
      </div>
      <Osd calm={calm} />
    </section>
  );
}

/** Vapor dibujado: dos hilos con contorno que suben y se deshacen sobre la taza (posición en % de la lámina). */
function Vapor({ x, y, small }: { x: number; y: number; small?: boolean }) {
  return (
    <span className={`vapor80 ${small ? 'vapor80-chico' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">
      {['M14 92C2 74 26 62 14 44S24 18 13 4', 'M34 92C22 72 46 60 34 40S44 20 35 10'].map((d, i) => (
        // Se mueve la envoltura y no el svg: así lo anima la tarjeta gráfica sin volver a dibujar el trazo
        <i key={i} style={{ animationDelay: `${i * -1.5}s` }}>
          <svg viewBox="0 0 48 96"><path d={d} fill="none" stroke="#140a26" strokeWidth="11" strokeLinecap="round" /><path d={d} fill="none" stroke="#fff4e0" strokeWidth="5.5" strokeLinecap="round" /></svg>
        </i>
      ))}
    </span>
  );
}

/** Ficha inclinada con un producto real de la carta: nombre, precio y botón de agregar. */
function Offer({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const { money } = useConfig();
  const { add, openDrawer } = useCart();
  const { notify } = useToast();
  const calm = useCalmMotion();
  const [quick, setQuick] = useState(false);
  const photo = useRef<HTMLDivElement>(null);
  const name = tr(product, i18n.language);
  const choose = product.variants.some((v) => v.active);

  function take() {
    if (choose) { setQuick(true); return; }
    add(product, null, 1);
    if (photo.current) flyToCart(photo.current, assetUrl(product.image_url), calm);
    notify(t('cart.added', { name }), 'success', { label: t('cart.view'), onClick: openDrawer });
  }

  return (
    <div className="ficha80-lugar" data-prof="0.02">
      <motion.article className="ficha80" initial={calm ? false : { opacity: 0, x: 120, rotate: 14 }} animate={{ opacity: 1, x: 0, rotate: 3 }} transition={{ type: 'spring', stiffness: 130, damping: 15, delay: 0.5 }}>
        <p className="ficha80-barra"><span>{t('home.featuredEyebrow')}</span><span aria-hidden>☆</span></p>
        <div ref={photo} className="ficha80-foto"><img src={assetUrl(product.image_url)} alt="" decoding="async" /></div>
        <div className="p-4">
          <h2 className="ficha80-nombre"><Link to={`/producto/${product.slug}`}>{name}</Link></h2>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="ficha80-precio">
              {money(product.final_price_cents)}
              {product.final_price_cents < product.price_cents && <s>{money(product.price_cents)}</s>}
            </p>
            <button type="button" className="btn-primary btn-sm" onClick={take}>{choose ? t('product.choose') : t('product.add')}</button>
          </div>
        </div>
      </motion.article>
      <ProductQuickView product={product} open={quick} onClose={() => setQuick(false)} />
    </div>
  );
}

/** Texto del reproductor de video, con el contador en marcha mientras la portada está en pantalla. */
function Osd({ calm }: { calm: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (calm) return;
    const start = Date.now();
    const id = window.setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight || !ref.current) return;
      const s = Math.floor((Date.now() - start) / 1000);
      ref.current.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }, 1000);
    return () => window.clearInterval(id);
  }, [calm]);
  return <p className="osd80" aria-hidden="true"><span>▶ PLAY</span><span>SP <span ref={ref}>0:00:00</span></span></p>;
}

/** Cinta inclinada que une la portada con lo que sigue. */
export function AnimeStrip({ words }: { words: string[] }) {
  if (!words.length) return null;
  const run = Array.from({ length: Math.max(2, Math.ceil(14 / words.length)) }, () => words).flat();
  return (
    <div className="cinta80" aria-hidden="true">
      <div className="cinta80-pista">
        {[0, 1].map((k) => <p key={k}>{run.map((w, i) => <span key={i}>{w}<b>☆</b></span>)}</p>)}
      </div>
    </div>
  );
}
