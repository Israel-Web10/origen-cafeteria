// Portada de chocolate: selector de sabores con la tableta en 3D y, al bajar, el relato en tres pasos.
// La misma tableta acompaña todo el recorrido: se abre, se parte y cambia de lado con el desplazamiento.
// Los sabores son los productos reales de la categoría "tabletas" (nombre, precio y existencias de la carta).
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import type { Product } from '../../types';
import type { StageHandle } from '../../components/ChocolateStage';
import { flavourFor } from '../../lib/flavours';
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
  const { money, settings } = useConfig();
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
  const flavour = useMemo(() => flavourFor(`${bar.name} ${bar.image_url ?? ''}`, index), [bar, index]);
  const name = tr(bar, i18n.language);
  // Palabra gigante de fondo: la parte del nombre que distingue al sabor
  const word = t(`chocolate.words.${flavour.id}`);

  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => stage.current?.setProgress(v * 3));

  const go = useCallback((n: number, byHand = true) => { if (byHand) setTouched(true); setIndex((n + bars.length) % bars.length); }, [bars.length]);
  // Los sabores pasan solos hasta que la persona elige uno
  useEffect(() => {
    if (touched || calm || bars.length < 2) return;
    const id = window.setInterval(() => { if (!document.hidden && window.scrollY < window.innerHeight * 0.4) go(index + 1, false); }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [touched, calm, bars.length, go, index]);

  function addToCart(e: React.MouseEvent<HTMLElement>) {
    add(bar, null, 1);
    if (!flyToCart(e.currentTarget, assetUrl(bar.image_url), calm)) openDrawer();
  }

  const ink = flavour.light ? 'text-espresso' : 'text-cream';
  const soft = flavour.light ? 'text-espresso/75' : 'text-cream/80';
  const steps = [1, 2, 3].map((n) => ({ eyebrow: t(`chocolate.step${n}.eyebrow`), title: t(`chocolate.step${n}.title`), text: t(`chocolate.step${n}.text`) }));

  return (
    <section ref={wrap} className={`relative ${ink} transition-colors duration-700`} style={{ backgroundColor: flavour.bg[1] }} aria-label={t('chocolate.label')}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Fondo del sabor: cada cambio se funde sobre el anterior */}
        <AnimatePresence initial={false}>
          <motion.div key={flavour.id} className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 45%, ${flavour.bg[0]} 0%, ${flavour.bg[1]} 78%)` }}
            initial={calm ? false : { opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }} />
        </AnimatePresence>
        <DotGrid colour={flavour.accent} className="absolute inset-0" />
        <GiantWord word={word} scroll={scrollYProgress} calm={calm} light={!!flavour.light} />
        {show3D ? (
          <Suspense fallback={null}>
            <ChocolateStage ref={stage} mode="story" flavour={flavour} title={word} onReady={() => setReady(true)} onFail={() => setCan3D(false)}
              className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`} />
          </Suspense>
        ) : bar.image_url && (
          <div className="absolute inset-0 flex items-center justify-center">
            <img src={assetUrl(bar.image_url)} alt="" className="w-[min(78vw,560px)] rounded-card shadow-lift" />
          </div>
        )}
      </div>

      <div className="relative -mt-[100svh]">
        {/* Portada */}
        <div className="h-[100svh] min-h-[600px] flex flex-col justify-end pb-6 sm:pb-9 pt-[var(--header-h)]">
          <div className="section w-full grid lg:grid-cols-[1fr_1fr] gap-5 items-end">
            <div>
              <p className="eyebrow mb-2" style={{ color: flavour.accent }}>{settings.slogan || t('home.eyebrow')}</p>
              <h1 className={`text-3xl sm:text-5xl max-w-md ${ink}`}>{t('chocolate.title')}</h1>
            </div>
            <div className="lg:text-right" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={bar.id} initial={calm ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.28 }}>
                  <p className={`font-display text-2xl ${ink}`}>{name}</p>
                  <p className={`text-sm max-w-sm lg:ml-auto ${soft}`}>{tr(bar, i18n.language, 'description')}</p>
                </motion.div>
              </AnimatePresence>
              <div className="flex flex-wrap lg:justify-end items-center gap-3 mt-3">
                <button className={flavour.light ? 'btn-primary' : 'btn-gold'} disabled={!bar.purchasable} onClick={addToCart}>
                  {bar.purchasable ? `${t('product.add')} · ${money(bar.final_price_cents)}` : t('product.unavailable')}
                </button>
                <Link to="/carta" className={flavour.light ? 'btn-outline' : 'btn-glass'}>{t('home.ctaMenu')}</Link>
              </div>
            </div>
          </div>
          {/* Sabores */}
          <div className="section w-full mt-5 flex items-center gap-2" role="group" aria-label={t('chocolate.choose')}>
            <Arrow dir={-1} light={flavour.light} label={t('chocolate.prev')} onClick={() => go(index - 1)} />
            <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
              {bars.map((b, i) => {
                const f = flavourFor(`${b.name} ${b.image_url ?? ''}`, i);
                const on = i === index % bars.length;
                return (
                  <button key={b.id} onClick={() => go(i)} aria-pressed={on}
                    className={`relative flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${on ? 'text-espresso border-transparent' : flavour.light ? 'border-espresso/25 hover:bg-espresso/10' : 'border-cream/30 hover:bg-cream/15'}`}>
                    {on && <motion.span layoutId="flavour-pill" className="absolute inset-0 rounded-full bg-cream shadow-soft" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative h-4 w-4 rounded-[5px] border border-black/15" style={{ background: f.choc }} aria-hidden />
                    <span className="relative">{t(`chocolate.words.${f.id}`)}</span>
                  </button>
                );
              })}
            </div>
            <Arrow dir={1} light={flavour.light} label={t('chocolate.next')} onClick={() => go(index + 1)} />
          </div>
        </div>

        {/* Relato: la tableta cambia de lado en cada paso */}
        {steps.map((s, i) => (
          <div key={i} className={`min-h-[100svh] flex ${i === 2 ? 'items-end lg:items-center' : 'items-end lg:items-center'} pb-16 lg:pb-0`}>
            <div className={`section w-full flex ${i === 1 ? 'lg:justify-end' : i === 2 ? 'justify-center text-center' : ''}`}>
              <motion.div className={`max-w-md rounded-card p-6 lg:p-8 backdrop-blur-md ${flavour.light ? 'bg-cream/70' : 'bg-black/25'}`}
                initial={calm ? false : { opacity: 0, y: 60 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ margin: '-20% 0px' }} transition={{ duration: 0.7, ease: [0.22, 0.8, 0.2, 1] }}>
                <p className="eyebrow mb-2" style={{ color: flavour.accent }}>{s.eyebrow}</p>
                <h2 className={`text-3xl md:text-5xl mb-3 ${ink}`}>{s.title}</h2>
                <p className={`text-lg ${soft}`}>{s.text}</p>
                {i === 2 && <Link to="/carta/tabletas" className={`mt-5 ${flavour.light ? 'btn-primary' : 'btn-gold'}`}>{t('chocolate.cta')}</Link>}
              </motion.div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow({ dir, light, label, onClick }: { dir: 1 | -1; light?: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} className={`shrink-0 h-10 w-10 rounded-full border flex items-center justify-center transition hover:scale-105 ${light ? 'border-espresso/30 hover:bg-espresso/10' : 'border-cream/35 hover:bg-cream/15'}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={dir < 0 ? 'rotate-180' : ''} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  );
}

/** Nombre del sabor en letras gigantes, detrás de la tableta. */
function GiantWord({ word, scroll, calm, light }: { word: string; scroll: ReturnType<typeof useScroll>['scrollYProgress']; calm: boolean; light: boolean }) {
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scroll, 'change', (v) => setHidden(v > 0.16));
  return (
    <div className={`absolute inset-x-0 top-[calc(var(--header-h)+2vh)] lg:top-[16vh] flex justify-center transition-opacity duration-500 ${hidden ? 'opacity-0' : ''}`} aria-hidden>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={word} className={`font-display font-semibold uppercase leading-none whitespace-nowrap select-none ${light ? 'text-espresso/90' : 'text-cream/95'}`}
          style={{ fontSize: `min(${Math.min(30, 118 / Math.max(3, word.length))}vw, 46vh)`, letterSpacing: '-0.02em' }}
          initial={calm ? false : { y: '60%', opacity: 0, filter: 'blur(14px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} exit={calm ? { opacity: 0 } : { y: '-50%', opacity: 0, filter: 'blur(14px)' }}
          transition={{ duration: 0.65, ease: [0.22, 0.8, 0.2, 1] }}>
          {word}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
