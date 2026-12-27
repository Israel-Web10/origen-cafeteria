// Segunda escena del inicio: selector de sabores con la tableta en 3D y, al bajar, el relato en tres pasos.
// Lleva el estilo anime de la portada: tableta en cel shading, líneas de velocidad, trama de puntos y viñetas.
// La misma tableta acompaña todo el recorrido: se abre, se parte y cambia de lado con el desplazamiento.
// Los sabores son los productos reales de la categoría "tabletas" (nombre, precio y existencias de la carta).
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import type { Product } from '../../types';
import type { StageHandle } from '../../components/ChocolateStage';
import { animeFlavour, flavourFor } from '../../lib/flavours';
import { wants3D } from '../../lib/wants3D';
import { tr } from '../../lib/format';
import { assetUrl } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useConfig, useCalmMotion } from '../../context/ConfigContext';
import { flyToCart } from '../../lib/flyToCart';
import { DotGrid } from '../../components/DotGrid';

const ChocolateStage = lazy(() => import('../../components/ChocolateStage'));
const AUTOPLAY_MS = 6500;

export function ChocolateHero({ bars }: { bars: Product[] }) {
  const { t, i18n } = useTranslation();
  const { money } = useConfig();
  const { add, openDrawer } = useCart();
  const calm = useCalmMotion();
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);
  const [ready, setReady] = useState(false);
  const [can3D, setCan3D] = useState(wants3D);
  const wrap = useRef<HTMLElement>(null);
  const stage = useRef<StageHandle>(null);
  const show3D = can3D && !calm;
  const bar = bars[index % bars.length];
  const flavour = useMemo(() => animeFlavour(flavourFor(`${bar.name} ${bar.image_url ?? ''}`, index)), [bar, index]);
  const name = tr(bar, i18n.language);
  // Palabra gigante de fondo: la parte del nombre que distingue al sabor
  const word = t(`chocolate.words.${flavour.id}`);

  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => stage.current?.setProgress(v * 3));

  const go = useCallback((n: number, byHand = true) => { if (byHand) setTouched(true); setIndex((n + bars.length) % bars.length); }, [bars.length]);
  // Los sabores pasan solos mientras el selector está a la vista, hasta que la persona elige uno
  useEffect(() => {
    if (touched || calm || bars.length < 2) return;
    const id = window.setInterval(() => {
      const top = wrap.current?.getBoundingClientRect().top ?? Infinity;
      if (!document.hidden && Math.abs(top) < window.innerHeight * 0.4) go(index + 1, false);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [touched, calm, bars.length, go, index]);

  function addToCart(e: React.MouseEvent<HTMLElement>) {
    add(bar, null, 1);
    if (!flyToCart(e.currentTarget, assetUrl(bar.image_url), calm)) openDrawer();
  }

  // En celular los sabores no caben todos: el elegido se acerca al centro de la fila
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = chips.current;
    const chip = row?.children[index % bars.length] as HTMLElement | undefined;
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  }, [index, bars.length, calm]);

  const steps = [1, 2, 3].map((n) => ({ eyebrow: t(`chocolate.step${n}.eyebrow`), title: t(`chocolate.step${n}.title`), text: t(`chocolate.step${n}.text`) }));

  return (
    <section ref={wrap} className={`relative cacao80 ${flavour.light ? 'cacao80-claro' : ''}`} style={{ backgroundColor: flavour.bg[1] }} aria-label={t('chocolate.label')}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Fondo del sabor: cada cambio se funde sobre el anterior */}
        <AnimatePresence initial={false}>
          <motion.div key={flavour.id} className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 45%, ${flavour.bg[0]} 0 26%, ${flavour.bg[1]} 74%)` }}
            initial={calm ? false : { opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }} />
        </AnimatePresence>
        <div className="rayos80 absolute inset-0" aria-hidden />
        <DotGrid colour={flavour.accent} gap={26} dot={2.1} className="absolute inset-0" />
        <GiantWord word={word} scroll={scrollYProgress} calm={calm} />
        {show3D ? (
          <Suspense fallback={null}>
            <ChocolateStage ref={stage} mode="story" toon flavour={flavour} title={word} onReady={() => setReady(true)} onFail={() => setCan3D(false)}
              className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`} />
          </Suspense>
        ) : bar.image_url && (
          <div className="absolute inset-0 flex items-center justify-center">
            <img src={assetUrl(bar.image_url)} alt="" className="marco80 w-[min(78vw,560px)]" />
          </div>
        )}
      </div>

      <div className="relative -mt-[100svh]">
        {/* Selector */}
        <div className="h-[100svh] min-h-[600px] flex flex-col justify-end pb-6 sm:pb-9 pt-[var(--header-h)]">
          <div className="section w-full grid lg:grid-cols-[1fr_1fr] gap-4 lg:gap-5 items-end">
            <div>
              <p className="ep-linea ep mb-3"><span>{t('chocolate.label')}</span></p>
              <h2 className="titular titular-tinta titular-medio">{t('chocolate.title')}</h2>
            </div>
            <div className="lg:justify-self-end w-full max-w-md" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={bar.id} className="vineta80 px-4 py-3 sm:p-4" initial={calm ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.28 }}>
                  <p className="font-cartel text-2xl leading-tight text-espresso">{name}</p>
                  <p className="text-[13px] sm:text-sm text-charcoal/80 mt-1">{tr(bar, i18n.language, 'description')}</p>
                </motion.div>
              </AnimatePresence>
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <button className="btn-primary" disabled={!bar.purchasable} onClick={addToCart}>
                  {bar.purchasable ? `${t('product.add')} · ${money(bar.final_price_cents)}` : t('product.unavailable')}
                </button>
                <Link to="/carta" className="btn-glass max-sm:hidden">{t('home.ctaMenu')}</Link>
              </div>
            </div>
          </div>
          {/* Sabores */}
          <div className="section w-full mt-5 flex items-center gap-2 max-sm:pr-20" role="group" aria-label={t('chocolate.choose')}>
            <Arrow dir={-1} label={t('chocolate.prev')} onClick={() => go(index - 1)} />
            <div ref={chips} className="relative flex gap-2.5 overflow-x-auto no-scrollbar py-1.5 px-1">
              {bars.map((b, i) => {
                const f = animeFlavour(flavourFor(`${b.name} ${b.image_url ?? ''}`, i));
                const on = i === index % bars.length;
                return (
                  <button key={b.id} onClick={() => go(i)} aria-pressed={on} className="sabor80">
                    {on && <motion.span layoutId="flavour-pill" className="absolute inset-0 bg-[var(--naranja)]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative h-4 w-4 border-2 border-[var(--tinta)]" style={{ background: f.choc }} aria-hidden />
                    <span className="relative">{t(`chocolate.words.${f.id}`)}</span>
                  </button>
                );
              })}
            </div>
            <Arrow dir={1} label={t('chocolate.next')} onClick={() => go(index + 1)} />
          </div>
        </div>

        {/* Relato: la tableta cambia de lado en cada paso */}
        {steps.map((s, i) => (
          <div key={i} className="min-h-[100svh] flex items-end lg:items-center pb-16 lg:pb-0">
            <div className={`section w-full flex ${i === 1 ? 'lg:justify-end' : i === 2 ? 'justify-center' : ''}`}>
              <motion.div className={`vineta80 vineta80-cola relative max-w-md p-6 lg:p-8 ${i === 2 ? 'text-center' : ''}`}
                initial={calm ? false : { opacity: 0, y: 60, rotate: 0 }} whileInView={{ opacity: 1, y: 0, rotate: calm ? 0 : [-1.6, 1.4, -1][i] }} viewport={{ margin: '-20% 0px' }} transition={{ duration: 0.7, ease: [0.22, 0.8, 0.2, 1] }}>
                <p className="ep-chapa inline-block font-mono text-xs uppercase mb-4">{s.eyebrow}</p>
                <h3 className="titular titular-corto mb-3">{s.title}</h3>
                <p className="text-lg text-charcoal/85">{s.text}</p>
                {i === 2 && <Link to="/carta/tabletas" className="btn-primary mt-5">{t('chocolate.cta')}</Link>}
              </motion.div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow({ dir, label, onClick }: { dir: 1 | -1; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} className="flecha80 shrink-0 max-sm:!hidden">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" className={dir < 0 ? 'rotate-180' : ''} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  );
}

/** Nombre del sabor en letras gigantes, detrás de la tableta. */
function GiantWord({ word, scroll, calm }: { word: string; scroll: ReturnType<typeof useScroll>['scrollYProgress']; calm: boolean }) {
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scroll, 'change', (v) => setHidden(v > 0.16));
  return (
    <div className={`absolute inset-x-0 top-[calc(var(--header-h)+2.4vh)] flex justify-center transition-opacity duration-500 ${hidden ? 'opacity-0' : ''}`} aria-hidden>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={word} className="palabra80" style={{ fontSize: `min(${Math.min(34, 168 / Math.max(3, word.length))}vw, 39vh)`, skewX: -7 }}
          initial={calm ? false : { y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: '-50%', opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 0.8, 0.2, 1] }}>
          {word}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
