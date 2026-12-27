import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { PageHeader } from '../ui';
import { showcase, type ShotId, type Slide } from '../showcaseContent';
import type { NodeId } from '../archModel';
import { LogoMark } from '../../components/Brand';
import { useCalmMotion } from '../../context/ConfigContext';
import { THEME_IDS } from '../../themes/registry';
import type { ObjectId } from '../../themes/elegante/objetos/objetos';
import { ObjectsTable, type Turn } from '../components/ObjectsTable';

const Cup3D = lazy(() => import('../../components/Cup3D'));
const Architecture3D = lazy(() => import('../components/Architecture3D'));

// Capturas reales de la web en un celular de 390 px (frontend/public/presentacion/)
const SHOT_SRC: Record<ShotId, string> = {
  portada: '/presentacion/movil-portada.webp', carta: '/presentacion/movil-carta.webp', producto: '/presentacion/movil-producto.webp',
  carrito: '/presentacion/movil-carrito.webp', pago: '/presentacion/movil-pago.webp', pedido: '/presentacion/movil-pedido.webp',
  panel: '/presentacion/movil-panel.webp', pedidos: '/presentacion/movil-pedidos.webp',
};
const CYCLE: ShotId[] = ['portada', 'carta', 'producto', 'carrito', 'pago', 'pedido', 'panel'];
const GALLERY: ShotId[] = ['carta', 'pago', 'pedido', 'panel'];

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Presentación de ORIGEN en diapositivas. Computadora: teclado (← → Inicio Fin F) y pantalla completa.
 * Celular: diapositiva vertical (texto arriba, visual abajo) y se cambia deslizando el dedo.
 */
export function Presentation() {
  const { i18n } = useTranslation();
  const c = showcase(i18n.language);
  const p = c.present;
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const total = p.slides.length;
  const go = useCallback((n: number) => setIndex(() => Math.max(0, Math.min(total - 1, n))), [total]);
  // iPhone (Safari) no permite pantalla completa de una sección de la página: ahí no se muestra el botón
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled;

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
      if (e.key.toLowerCase() === 'f' && canFull) toggleFull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, total, toggleFull, canFull]);

  // Deslizar con el dedo (no sobre los modelos 3D, que se giran arrastrando)
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('canvas, .escena, button, a')) { swipe.current = null; return; }
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
  };

  const slide = p.slides[index];
  const archNodes = useMemo(() => c.arch.nodes.map(({ id, label, sub }) => ({ id, label, sub })), [c]);
  const stageSize = full
    ? 'h-[100dvh] w-screen'
    : 'rounded-card w-full h-[calc(100svh-12rem)] min-h-[32rem] max-h-[50rem] md:h-auto md:min-h-0 md:aspect-[16/9] md:max-h-[78vh]';

  return (
    <div>
      <PageHeader title={p.title} subtitle={p.subtitle} />
      <div ref={stage} className={`relative overflow-hidden bg-espresso text-cream touch-pan-y ${stageSize}`}
        onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; }}
        role="region" aria-roledescription="carousel" aria-label={p.title}>
        <div className="absolute inset-0 grain opacity-50 pointer-events-none" aria-hidden />
        <div className="absolute -right-32 -top-32 h-[30rem] w-[30rem] rounded-full bg-gold/20 blur-3xl pointer-events-none" aria-hidden />
        {/* Fundido cruzado: la diapositiva nueva entra mientras la anterior sale */}
        <AnimatePresence initial={false}>
          <motion.div key={index}
            className="absolute inset-0 grid grid-rows-[auto_minmax(0,1fr)] md:grid-rows-1 md:grid-cols-[1.05fr_1fr] md:items-center gap-4 md:gap-6 px-5 sm:px-12 lg:px-16 pt-6 pb-[4.75rem] md:pt-10 md:pb-[4.5rem]"
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            aria-roledescription="slide" aria-label={`${index + 1} / ${total}`}>
            <div className="min-w-0">
              <p className="text-gold-light/90 text-sm tabular-nums mb-2 md:mb-3">{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</p>
              <h2 className={`font-display text-cream leading-[1.05] ${full ? 'text-3xl sm:text-5xl lg:text-6xl' : 'text-[1.7rem] sm:text-4xl lg:text-5xl'}`}>{slide.title}</h2>
              <p className={`text-cream/75 mt-3 md:mt-4 max-w-xl ${full ? 'text-base sm:text-xl lg:text-2xl' : 'text-[15px] sm:text-lg'}`}>{slide.text}</p>
              <SlideList slide={slide} full={full} />
            </div>
            <div className={`relative h-full min-h-0 ${slide.visual === 'cost' ? 'hidden md:block' : ''}`}>
              <Visual slide={slide} archNodes={archNodes} zone={c.arch.zone} full={full} shots={p.shots} objects={Object.keys(c.arch.design.objects) as ObjectId[]} />
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Controles */}
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 sm:gap-3 px-3 sm:px-6 py-3 bg-gradient-to-t from-espresso via-espresso/85 to-transparent">
          <button className="btn-glass btn-sm min-w-[2.75rem]" onClick={() => go(index - 1)} disabled={index === 0} aria-label={p.prev}>
            <span aria-hidden className="sm:hidden">←</span><span className="hidden sm:inline">{p.prev}</span>
          </button>
          <div className="flex-1 flex justify-center items-center" role="tablist">
            {/* Celular: barra de progreso. Pantallas grandes: un punto por diapositiva, con área de toque de 24 px */}
            <div className="sm:hidden h-1 w-full max-w-[10rem] rounded-full bg-cream/20 overflow-hidden" aria-hidden>
              <div className="h-full bg-gold transition-all duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
            </div>
            <div className="hidden sm:flex items-center">
              {p.slides.map((s, i) => (
                <button key={i} role="tab" aria-selected={i === index} aria-label={s.title} onClick={() => go(i)} className="group grid place-items-center h-6 px-1">
                  <span className={`block h-1.5 rounded-full transition-all ${i === index ? 'w-8 bg-gold' : 'w-3 bg-cream/30 group-hover:bg-cream/60'}`} />
                </button>
              ))}
            </div>
          </div>
          {canFull && (
            <button className="btn-glass btn-sm" onClick={toggleFull} aria-label={full ? p.exit : p.fullscreen}>
              <span aria-hidden className="sm:hidden">⛶</span><span className="hidden sm:inline">{full ? p.exit : p.fullscreen}</span>
            </button>
          )}
          <button className="btn-gold btn-sm min-w-[2.75rem]" onClick={() => go(index + 1)} disabled={index === total - 1} aria-label={p.next}>
            <span aria-hidden className="sm:hidden">→</span><span className="hidden sm:inline">{p.next}</span>
          </button>
        </div>
      </div>
      <p className="text-xs text-charcoal/55 mt-3"><span className="hidden md:inline">{p.keys}</span><span className="md:hidden">{p.swipe}</span></p>
    </div>
  );
}

function SlideList({ slide, full }: { slide: Slide; full: boolean }) {
  if (slide.figures) {
    return (
      <dl className={`grid grid-cols-2 gap-x-6 gap-y-4 md:gap-x-8 md:gap-y-5 mt-5 md:mt-8 max-w-xl ${slide.visual === 'cost' ? 'md:hidden' : ''}`}>
        {slide.figures.map(([value, label], i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08 }}>
            <dt className={`font-display text-gold-light tabular-nums ${full ? 'text-4xl lg:text-6xl' : 'text-2xl sm:text-3xl lg:text-4xl'}`}>{value}</dt>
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
    <List className={`mt-4 md:mt-7 space-y-2 md:space-y-3 max-w-xl ${full ? 'text-base lg:text-xl' : 'text-sm sm:text-base'}`}>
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

/** Teléfono con una captura real de la web. */
function Phone({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative aspect-[390/844] rounded-[1.4rem] sm:rounded-[2rem] border-[4px] sm:border-[6px] border-[#1b120c] bg-[#1b120c] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.65)] overflow-hidden ${className}`}>
      <img src={src} alt={alt} loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover object-top select-none" />
      <span className="absolute top-1.5 left-1/2 -translate-x-1/2 h-1.5 w-10 sm:w-14 rounded-full bg-[#1b120c]" aria-hidden />
    </div>
  );
}

/** Un teléfono que va mostrando, una tras otra, las pantallas del recorrido del cliente. */
function CyclingPhone({ shots }: { shots: Record<ShotId, string> }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => setI((n) => (n + 1) % CYCLE.length), 2600);
    return () => clearInterval(id);
  }, []);
  const id = CYCLE[i];
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
      <motion.div initial={{ rotateY: -16, y: 16, opacity: 0 }} animate={{ rotateY: -6, y: 0, opacity: 1 }} transition={{ duration: 0.7 }}
        className="relative h-[calc(100%-2rem)] max-h-[34rem] aspect-[390/844]" style={{ transformPerspective: 900 }}>
        <AnimatePresence initial={false}>
          <motion.div key={id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <Phone src={SHOT_SRC[id]} alt={shots[id]} className="h-full" />
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <p className="text-xs text-cream/70 tabular-nums" aria-live="polite">{shots[id]}</p>
    </div>
  );
}

/** El inicio en cada estilo, uno delante del otro (las mismas capturas del catálogo de Estilos). */
function StyleStack() {
  return (
    <div className="absolute inset-0 grid place-items-center [container-type:size]" aria-hidden="true">
      <div className="relative aspect-[16/12] w-[min(100cqw,125cqh)]">
        {THEME_IDS.map((id, i) => (
          <motion.img key={id} src={`/media/estilos/${id}-inicio-pc.webp`} alt="" className="absolute w-[62%] rounded-lg sm:rounded-xl shadow-[0_24px_60px_-12px_rgb(0_0_0/0.65)] ring-1 ring-cream/25" style={{ left: `${i * 19}%`, top: `${i * 24}%` }}
            initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
        ))}
      </div>
    </div>
  );
}

/** Los objetos del estilo elegante: la mesa gira sola hasta que alguien la mueve con la mano. */
function ObjectsStage({ ids }: { ids: ObjectId[] }) {
  const calm = useCalmMotion();
  const [on, setOn] = useState<Turn>({ i: 0 });
  const count = ids.length;
  useEffect(() => {
    if (calm || on.own) return;
    const id = setTimeout(() => setOn({ i: (on.i + 1) % count }), 4200);
    return () => clearTimeout(id);
  }, [calm, on, count]);
  return (
    <div className="papel-e absolute inset-0 overflow-hidden rounded-2xl bg-[rgb(var(--e-hoja))]">
      <ObjectsTable className="h-full [--aire:1.12]" ids={ids} on={on} setOn={setOn} />
    </div>
  );
}

function Visual({ slide, archNodes, zone, full, shots, objects }: { slide: Slide; archNodes: { id: NodeId; label: string; sub: string }[]; zone: string; full: boolean; shots: Record<ShotId, string>; objects: ObjectId[] }) {
  const { t } = useTranslation();
  switch (slide.visual) {
    case 'cup':
      return <Suspense fallback={null}><Cup3D className="absolute inset-0" /></Suspense>;
    case 'arch':
      return (
        <div className="absolute inset-0 rounded-2xl overflow-hidden border border-cream/10">
          <Suspense fallback={null}><Architecture3D nodes={archNodes} zone={zone} selected={null} onSelect={() => {}} flow={null} className="h-full" /></Suspense>
        </div>
      );
    case 'style':
      return <StyleStack />;
    case 'objects':
      return <ObjectsStage ids={objects} />;
    case 'cost': {
      const [main, ...rest] = slide.figures ?? [];
      return (
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className={`font-display text-gold-light tabular-nums ${full ? 'text-8xl' : 'text-6xl lg:text-7xl'}`}>{main?.[0]}</p>
            <p className="text-cream/70 mt-2">{main?.[1]}</p>
            {rest.map(([value, label]) => (
              <div key={label} className="mt-6">
                <p className="font-display text-3xl text-cream">{value}</p>
                <p className="text-cream/60 text-sm">{label}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }
    case 'phone':
      return <CyclingPhone shots={shots} />;
    case 'gallery': {
      // El ancho manda: 3 teléfonos (4 en pantalla completa) que siempre caben en su columna, sin tapar el texto
      const list = full ? GALLERY : GALLERY.slice(0, 3);
      return (
        <div className="absolute inset-0 flex items-center justify-center gap-[3%]">
          {list.map((id, i) => (
            <motion.figure key={id} className={`${full ? 'w-[22%]' : 'w-[30%]'} max-w-[11rem] flex flex-col items-center gap-1.5`}
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: i % 2 ? 14 : 0 }} transition={{ delay: 0.1 + i * 0.1, duration: 0.6 }}>
              <Phone src={SHOT_SRC[id]} alt={shots[id]} className="w-full" />
              <figcaption className="text-[11px] sm:text-xs text-cream/75 whitespace-nowrap">{shots[id]}</figcaption>
            </motion.figure>
          ))}
        </div>
      );
    }
    case 'panel':
      return (
        <div className="absolute inset-0 grid place-items-center">
          <motion.div initial={{ rotateX: 14, rotateY: -16, opacity: 0, y: 20 }} animate={{ rotateX: 8, rotateY: -10, opacity: 1, y: 0 }} transition={{ duration: 0.8 }}
            className="w-full max-w-md rounded-2xl bg-cream text-espresso p-4 shadow-2xl" style={{ transformPerspective: 1000 }}>
            <div className="rounded-xl bg-espresso text-cream p-3">
              <p className="text-[10px] text-cream/60">{t('admin.dash.hero.revenue')}</p>
              <p className="font-display text-2xl">CA$3,933</p>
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
            className="relative h-32 w-32 sm:h-56 sm:w-56 lg:h-64 lg:w-64 rounded-[2rem] sm:rounded-[3rem] bg-gradient-to-br from-gold to-gold-dark shadow-2xl grid place-items-center">
            <LogoMark className="w-16 h-16 sm:w-28 sm:h-28 opacity-90" />
            <div className="absolute -inset-4 sm:-inset-6 rounded-[2.6rem] sm:rounded-[3.6rem] border border-gold/30" />
            <div className="absolute -inset-8 sm:-inset-12 rounded-[3.2rem] sm:rounded-[4.2rem] border border-gold/15" />
          </motion.div>
        </div>
      );
  }
}
