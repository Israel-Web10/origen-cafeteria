import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { PageHeader } from '../ui';
import { showcase, type Slide } from '../showcaseContent';
import type { NodeId } from '../archModel';
import { LogoMark } from '../../components/Brand';

const Cup3D = lazy(() => import('../../components/Cup3D'));
const Architecture3D = lazy(() => import('../components/Architecture3D'));

/** Presentación de ORIGEN en diapositivas: teclado (← → F), pantalla completa y un visual propio por diapositiva. */
export function Presentation() {
  const { i18n } = useTranslation();
  const c = showcase(i18n.language);
  const p = c.present;
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const total = p.slides.length;
  const go = useCallback((n: number) => setIndex(() => Math.max(0, Math.min(total - 1, n))), [total]);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stage.current?.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const onFull = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(index + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(index - 1); }
      if (e.key === 'Home') go(0);
      if (e.key === 'End') go(total - 1);
      if (e.key.toLowerCase() === 'f') toggleFull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, total, toggleFull]);

  const slide = p.slides[index];
  const archNodes = useMemo(() => c.arch.nodes.map(({ id, label, sub }) => ({ id, label, sub })), [c]);

  return (
    <div>
      <PageHeader title={p.title} subtitle={p.subtitle} />
      <div ref={stage} className={`relative overflow-hidden bg-espresso text-cream ${full ? 'h-screen w-screen' : 'rounded-card aspect-[16/9] max-h-[78vh] w-full'}`}
        role="region" aria-roledescription="carousel" aria-label={p.title}>
        <div className="absolute inset-0 grain opacity-50 pointer-events-none" aria-hidden />
        <div className="absolute -right-32 -top-32 h-[30rem] w-[30rem] rounded-full bg-gold/20 blur-3xl pointer-events-none" aria-hidden />
        {/* Fundido cruzado: la diapositiva nueva entra mientras la anterior sale */}
        <AnimatePresence initial={false}>
          <motion.div key={index} className="absolute inset-0 grid md:grid-cols-[1.05fr_1fr] items-center gap-6 px-6 sm:px-12 lg:px-16 py-10"
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            aria-roledescription="slide" aria-label={`${index + 1} / ${total}`}>
            <div className="min-w-0">
              <p className="text-gold-light/90 text-sm tabular-nums mb-3">{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</p>
              <h2 className={`font-display text-cream leading-[1.05] ${full ? 'text-6xl' : 'text-3xl sm:text-4xl lg:text-5xl'}`}>{slide.title}</h2>
              <p className={`text-cream/75 mt-4 max-w-xl ${full ? 'text-2xl' : 'text-base sm:text-lg'}`}>{slide.text}</p>
              <SlideList slide={slide} full={full} />
            </div>
            <div className="relative h-full min-h-[12rem] hidden md:block">
              <Visual slide={slide} archNodes={archNodes} full={full} />
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Controles */}
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 sm:px-6 py-3 bg-gradient-to-t from-espresso/90 to-transparent">
          <button className="btn-glass btn-sm" onClick={() => go(index - 1)} disabled={index === 0}>{p.prev}</button>
          <div className="flex-1 flex justify-center gap-1.5" role="tablist">
            {p.slides.map((s, i) => (
              <button key={i} role="tab" aria-selected={i === index} aria-label={s.title} onClick={() => go(i)}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-8 bg-gold' : 'w-3 bg-cream/30 hover:bg-cream/60'}`} />
            ))}
          </div>
          <button className="btn-glass btn-sm" onClick={toggleFull}>{full ? p.exit : p.fullscreen}</button>
          <button className="btn-gold btn-sm" onClick={() => go(index + 1)} disabled={index === total - 1}>{p.next}</button>
        </div>
      </div>
      <p className="text-xs text-charcoal/55 mt-3">{p.keys}</p>
    </div>
  );
}

function SlideList({ slide, full }: { slide: Slide; full: boolean }) {
  if (slide.figures) {
    return (
      <dl className={`grid grid-cols-2 gap-x-8 gap-y-5 mt-8 max-w-xl ${slide.visual === 'cost' ? 'md:hidden' : ''}`}>
        {slide.figures.map(([value, label], i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08 }}>
            <dt className={`font-display text-gold-light tabular-nums ${full ? 'text-6xl' : 'text-3xl lg:text-4xl'}`}>{value}</dt>
            <dd className="text-cream/70 text-sm mt-1">{label}</dd>
          </motion.div>
        ))}
      </dl>
    );
  }
  if (!slide.items) return null;
  const ordered = slide.visual === 'steps' || slide.visual === 'next';
  const List = ordered ? 'ol' : 'ul';
  return (
    <List className={`mt-7 space-y-3 max-w-xl ${full ? 'text-xl' : 'text-sm sm:text-base'}`}>
      {slide.items.map((item, i) => (
        <motion.li key={item} className="flex items-start gap-3" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07 }}>
          <span className={`mt-0.5 shrink-0 grid place-items-center rounded-full text-[11px] font-semibold ${ordered ? 'h-6 w-6 bg-gold text-espresso' : 'h-2 w-2 mt-2 bg-gold-light'}`} aria-hidden>
            {ordered ? i + 1 : ''}
          </span>
          <span className="text-cream/90">{item}</span>
        </motion.li>
      ))}
    </List>
  );
}

function Visual({ slide, archNodes, full }: { slide: Slide; archNodes: { id: NodeId; label: string; sub: string }[]; full: boolean }) {
  const { t } = useTranslation();
  switch (slide.visual) {
    case 'cup':
      return <Suspense fallback={null}><Cup3D className="absolute inset-0" /></Suspense>;
    case 'arch':
      return (
        <div className="absolute inset-0 rounded-2xl overflow-hidden border border-cream/10">
          <Suspense fallback={null}><Architecture3D nodes={archNodes} selected={null} onSelect={() => {}} flow={null} className="h-full" /></Suspense>
        </div>
      );
    case 'cost':
      return (
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className={`font-display text-gold-light tabular-nums ${full ? 'text-8xl' : 'text-6xl lg:text-7xl'}`}>{slide.figures?.[0][0]}</p>
            <p className="text-cream/70 mt-2">{slide.figures?.[0][1]}</p>
            <p className="font-display text-3xl text-cream mt-8">{slide.figures?.[1][0]}</p>
            <p className="text-cream/60 text-sm">{slide.figures?.[1][1]}</p>
          </div>
        </div>
      );
    case 'phone':
      return (
        <div className="absolute inset-0 grid place-items-center">
          <motion.div initial={{ rotateY: -18, y: 16, opacity: 0 }} animate={{ rotateY: -8, y: 0, opacity: 1 }} transition={{ duration: 0.7 }}
            className="w-48 lg:w-56 aspect-[9/19] rounded-[2.2rem] border-[6px] border-cream/85 bg-cream shadow-2xl overflow-hidden [transform-style:preserve-3d]" style={{ perspective: 900 }}>
            <div className="h-full flex flex-col">
              <div className="bg-espresso text-cream px-3 py-3 flex items-center gap-2"><LogoMark className="w-6 h-6" /><span className="font-display text-sm tracking-widest">ORIGEN</span></div>
              <div className="p-3 space-y-2 flex-1">
                {[0.9, 0.7, 0.8, 0.6].map((w, i) => (
                  <div key={i} className="flex gap-2 items-center rounded-lg bg-almond/60 p-2">
                    <div className="h-8 w-8 rounded-md bg-gold/60" />
                    <div className="flex-1 space-y-1"><div className="h-2 rounded bg-espresso/40" style={{ width: `${w * 100}%` }} /><div className="h-2 w-1/3 rounded bg-gold/70" /></div>
                  </div>
                ))}
              </div>
              <div className="m-3 rounded-full bg-espresso text-cream text-[10px] text-center py-2">Bs 56,00</div>
            </div>
          </motion.div>
        </div>
      );
    case 'panel':
      return (
        <div className="absolute inset-0 grid place-items-center">
          <motion.div initial={{ rotateX: 14, rotateY: -16, opacity: 0, y: 20 }} animate={{ rotateX: 8, rotateY: -10, opacity: 1, y: 0 }} transition={{ duration: 0.8 }}
            className="w-full max-w-md rounded-2xl bg-cream text-espresso p-4 shadow-2xl" style={{ transformPerspective: 1000 }}>
            <div className="rounded-xl bg-espresso text-cream p-3">
              <p className="text-[10px] text-cream/60">{t('admin.dash.hero.revenue')}</p>
              <p className="font-display text-2xl">Bs 10.553</p>
              <svg viewBox="0 0 200 40" className="w-full h-10 mt-1" aria-hidden><path d="M0,32 L20,26 L40,30 L60,18 L80,22 L100,10 L120,16 L140,8 L160,14 L180,6 L200,12" fill="none" stroke="rgb(var(--c-gold-light))" strokeWidth="2" /></svg>
            </div>
            <div className="grid grid-cols-12 gap-[3px] mt-3" aria-hidden>
              {Array.from({ length: 48 }, (_, i) => <div key={i} className="aspect-square rounded-[3px]" style={{ background: `rgb(var(--c-gold-dark) / ${(0.12 + ((i * 37) % 11) / 12).toFixed(2)})` }} />)}
            </div>
          </motion.div>
        </div>
      );
    case 'numbers':
    case 'security':
    case 'steps':
    case 'next':
    default:
      return (
        <div className="absolute inset-0 grid place-items-center" aria-hidden>
          <motion.div initial={{ scale: 0.85, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            className="relative h-56 w-56 lg:h-64 lg:w-64 rounded-[3rem] bg-gradient-to-br from-gold to-gold-dark shadow-2xl grid place-items-center">
            <LogoMark className="w-28 h-28 opacity-90" />
            <div className="absolute -inset-6 rounded-[3.6rem] border border-gold/30" />
            <div className="absolute -inset-12 rounded-[4.2rem] border border-gold/15" />
          </motion.div>
        </div>
      );
  }
}
