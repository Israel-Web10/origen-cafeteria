// Sección fija con un video que avanza con el desplazamiento (secuencia de cuadros en un canvas, como las páginas de
// producto de Apple o la web de cafetería de referencia). Dos formas:
//   mode="fill": el título empieza apagado y se enciende línea por línea; al final aparecen el texto y los botones.
//   mode="hero": portada de página. Todo se ve desde el inicio; al bajar, el video avanza y el texto se retira
//                línea por línea (de abajo hacia arriba) para dejar la escena sola antes del contenido.
//
// Los cuadros salen de un video con scripts/video-frames.mjs (d = computadora 960×540, m = celular 540×720). Se
// descargan solo al acercarse, primero unos pocos repartidos y luego el resto. Con "modo ligero", movimiento
// reducido, ahorro de datos o conexión 2G/3G se muestra el último cuadro fijo con el mismo texto.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '../context/ConfigContext';

export interface FrameSet { n: number; dir: string }
export interface SequenceFrames { desktop: FrameSet; mobile: FrameSet }
const frameSrc = (set: FrameSet, i: number) => `${set.dir}${String(i + 1).padStart(2, '0')}.webp`;

const slowNetwork = () => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c?.saveData || /(^|-)(2g|3g)$/.test(c?.effectiveType || '');
};

/** Orden de descarga: el primero, el último y luego a la mitad de cada tramo (la animación funciona desde el inicio). */
function loadOrder(n: number) {
  const out: number[] = [0, n - 1];
  const seen = new Set(out);
  for (let step = 2 ** Math.ceil(Math.log2(n)); step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < n; i += step) if (!seen.has(i)) { seen.add(i); out.push(i); }
    if (step === 1) break;
  }
  return out;
}

/** Línea del título: en "fill" se enciende en su tramo; en "hero" se apaga (la última primero). */
function TitleLine({ text, index, count, progress, mode }: { text: string; index: number; count: number; progress: MotionValue<number>; mode: 'fill' | 'hero' }) {
  const fillRange = [0.06 + index * 0.13, 0.2 + index * 0.13];
  const k = count - 1 - index; // en "hero" se retira primero la de abajo
  const heroRange = [0.5 + k * 0.08, 0.62 + k * 0.08];
  const opacity = useTransform(progress, mode === 'fill' ? fillRange : heroRange, mode === 'fill' ? [0.2, 1] : [1, 0.08]);
  const x = useTransform(progress, mode === 'fill' ? fillRange : heroRange, mode === 'fill' ? [-18, 0] : [0, -24]);
  return <motion.span className="block" style={{ opacity, x }}>{text}</motion.span>;
}

export function ScrollSequence({ id, frames: framesConfig, mode, eyebrow, lines, headingLevel = 'h2', titleClass = 'text-[3.1rem] leading-[0.95] sm:text-7xl lg:text-8xl text-glow', backdrop = '#2a1a12', caption, children, onProgress }: {
  id: string; frames: SequenceFrames; mode: 'fill' | 'hero'; eyebrow: ReactNode; lines: string[]; headingLevel?: 'h1' | 'h2';
  /** Letra del título y color bajo el video en celular (el inicio usa los de su estilo) */
  titleClass?: string; backdrop?: string;
  caption: string; children?: ReactNode; onProgress?: (p: number) => void;
}) {
  const calm = useCalmMotion();
  const [mobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const set = mobile ? framesConfig.mobile : framesConfig.desktop;
  const [still] = useState(() => calm || slowNetwork());
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<(HTMLImageElement | null)[]>([]);
  const wanted = useRef(0);
  const drawn = useRef(-1);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });

  // Dibuja el cuadro pedido o, si aún no llegó, el más cercano ya descargado
  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const list = frames.current;
    let idx = -1;
    for (let d = 0; d < set.n && idx < 0; d++) {
      if (list[wanted.current - d]) idx = wanted.current - d;
      else if (list[wanted.current + d]) idx = wanted.current + d;
    }
    if (idx < 0 || idx === drawn.current) return;
    const img = list[idx]!;
    const g = c.getContext('2d');
    if (!g) return;
    if (mobile) {
      // Celular: el cuadro entero a lo ancho, arriba; el texto va abajo sobre el fondo oscuro
      const s = c.width / img.naturalWidth;
      const h = img.naturalHeight * s;
      g.fillStyle = backdrop;
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, Math.max(0, (c.height - h) * 0.12), c.width, h);
    } else {
      const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
    drawn.current = idx;
  }, [set, mobile, backdrop]);

  // Tamaño del canvas = su caja × densidad de pantalla (máx. 2)
  useEffect(() => {
    const c = canvas.current;
    if (still || !c) return;
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      drawn.current = -1;
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, [still, draw]);

  // Descarga cuando la sección está a menos de una pantalla y media (en "hero", de inmediato)
  useEffect(() => {
    const el = section.current;
    if (still || !el) return;
    let cancelled = false;
    const start = () => {
      const order = loadOrder(set.n);
      let next = 0;
      const worker = async () => {
        while (!cancelled && next < order.length) {
          const i = order[next++];
          const img = new Image();
          img.decoding = 'async';
          img.src = frameSrc(set, i);
          try { await img.decode(); } catch { continue; }
          if (cancelled) return;
          frames.current[i] = img;
          draw();
        }
      };
      for (let k = 0; k < 6; k++) void worker();
    };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { io.disconnect(); start(); }
    }, { rootMargin: '150% 0px' });
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); };
  }, [still, set, draw]);

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    onProgress?.(p);
    if (still) return;
    wanted.current = Math.round(Math.min(1, Math.max(0, p)) * (set.n - 1));
    requestAnimationFrame(draw);
  });

  const panelOpacity = useTransform(scrollYProgress, mode === 'fill' ? [0.5, 0.68] : [0.42, 0.6], mode === 'fill' ? [0, 1] : [1, 0]);
  const panelY = useTransform(scrollYProgress, mode === 'fill' ? [0.5, 0.68] : [0.42, 0.6], mode === 'fill' ? [28, 0] : [0, -20]);
  const bar = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const Heading = headingLevel;

  return (
    <section ref={section} aria-labelledby={id} className={still ? 'relative' : 'relative h-[250vh] md:h-[300vh]'}>
      <div className={still ? `relative ${mode === 'hero' ? 'min-h-[100svh]' : 'min-h-[80svh]'} overflow-hidden bg-espresso` : 'sticky top-0 h-[100svh] overflow-hidden bg-espresso'}>
        {still
          ? <img src={frameSrc(set, set.n - 1)} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          : (
            <>
              {/* Primer cuadro como imagen inmediata: se ve mientras llegan los demás (antes la portada quedaba negra) */}
              <img src={frameSrc(set, 0)} alt="" decoding="async" aria-hidden
                className={mobile ? 'absolute inset-x-0 top-0 w-full' : 'absolute inset-0 h-full w-full object-cover'} />
              <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
            </>
          )}
        {/* Celular: oscuro abajo (el texto va abajo). Computadora: oscuro a la izquierda. */}
        <div className="absolute inset-0 bg-gradient-to-t from-espresso from-30% via-espresso/40 via-55% to-espresso/0 md:from-0% md:via-50% md:bg-gradient-to-r md:from-espresso/90 md:via-espresso/50 md:to-transparent" aria-hidden />
        <div className="relative h-full section flex flex-col justify-end md:justify-center pb-14 md:pb-0 pt-[var(--header-h)]">
          <div className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-light mb-4">{eyebrow}</div>
          <Heading id={id} className={`font-display text-cream ${titleClass}`} aria-label={lines.join(' ')}>
            {still ? lines.map((l, i) => <span key={i} className="block">{l}</span>)
              : lines.map((l, i) => <TitleLine key={i} text={l} index={i} count={lines.length} progress={scrollYProgress} mode={mode} />)}
          </Heading>
          {children && <motion.div className="mt-6 max-w-md" style={still ? undefined : { opacity: panelOpacity, y: panelY }}>{children}</motion.div>}
        </div>
        <div className="absolute bottom-0 inset-x-0 section flex items-center gap-4 pb-4 text-[11px] text-cream/60">
          <span>{caption}</span>
          {!still && (
            <span className="relative h-px flex-1 max-w-[12rem] bg-cream/20 overflow-hidden" aria-hidden>
              <motion.span className="absolute inset-0 bg-gold origin-left" style={{ scaleX: bar }} />
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
