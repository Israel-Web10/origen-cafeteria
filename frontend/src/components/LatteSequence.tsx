// "Cada taza se dibuja a mano": la sección queda fija mientras se desplaza y el latte art se forma cuadro a cuadro
// (secuencia de imágenes en un canvas, como las páginas de producto de Apple). El título se va llenando de color línea
// por línea y al final aparecen el texto y los botones.
//
// Cuadros en frontend/public/media/secuencia/latte/ (d = computadora 960×540, m = celular 540×720), generados con
// scripts/video-frames.mjs a partir de media/video/cafeteria.mp4 (video ilustrativo). Se descargan solo cuando la
// sección se acerca, primero unos pocos repartidos y luego el resto. Con "modo ligero", movimiento reducido, ahorro
// de datos o conexión 2G/3G se muestra una sola imagen fija con el mismo texto.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '../context/ConfigContext';
import { Magnetic } from './Motion3D';

interface FrameSet { n: number; dir: string }
const DESKTOP: FrameSet = { n: 64, dir: '/media/secuencia/latte/d/' };
const MOBILE: FrameSet = { n: 48, dir: '/media/secuencia/latte/m/' };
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

/** Una línea del título que pasa de apagada a encendida en su tramo del desplazamiento. */
function TitleLine({ text, index, progress }: { text: string; index: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0.06 + index * 0.13, 0.2 + index * 0.13], [0.2, 1]);
  const x = useTransform(progress, [0.06 + index * 0.13, 0.2 + index * 0.13], [-18, 0]);
  return <motion.span className="block" style={{ opacity, x }}>{text}</motion.span>;
}

export function LatteSequence() {
  const { t } = useTranslation();
  const calm = useCalmMotion();
  const [set] = useState<FrameSet>(() => (window.matchMedia('(max-width: 767px)').matches ? MOBILE : DESKTOP));
  const [still] = useState(() => calm || slowNetwork());
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<(HTMLImageElement | null)[]>([]);
  const wanted = useRef(0);
  const drawn = useRef(-1);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });

  // Dibuja el cuadro pedido o, si aún no llegó, el más cercano ya descargado (recorte tipo "cover")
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
    if (set === MOBILE) {
      // Celular: el cuadro entero a lo ancho, arriba (la taza y el dibujo completos); el texto va abajo sobre el fondo
      const s = c.width / img.naturalWidth;
      const h = img.naturalHeight * s;
      g.fillStyle = '#2a1a12';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, Math.max(0, (c.height - h) * 0.12), c.width, h);
    } else {
      const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
    drawn.current = idx;
  }, [set]);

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

  // Descarga cuando la sección está a menos de una pantalla y media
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
    if (still) return;
    wanted.current = Math.round(Math.min(1, Math.max(0, p)) * (set.n - 1));
    requestAnimationFrame(draw);
  });

  const panelOpacity = useTransform(scrollYProgress, [0.5, 0.68], [0, 1]);
  const panelY = useTransform(scrollYProgress, [0.5, 0.68], [28, 0]);
  const bar = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const lines = [t('home.latte.line1'), t('home.latte.line2'), t('home.latte.line3')];

  const text = (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-light mb-4">{t('home.latte.eyebrow')}</p>
      <h2 id="latte-title" className="font-display text-cream text-[3.1rem] leading-[0.95] sm:text-7xl lg:text-8xl text-glow" aria-label={lines.join(' ')}>
        {still ? lines.map((l) => <span key={l} className="block">{l}</span>) : lines.map((l, i) => <TitleLine key={i} text={l} index={i} progress={scrollYProgress} />)}
      </h2>
      <motion.div className="mt-6 max-w-md" style={still ? undefined : { opacity: panelOpacity, y: panelY }}>
        <p className="text-cream/85 text-base md:text-lg leading-relaxed">{t('home.latte.text')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Magnetic><Link to="/carta" className="btn-gold">{t('home.latte.cta')}</Link></Magnetic>
          <Link to="/historia" className="btn-glass">{t('home.latte.secondary')}</Link>
        </div>
      </motion.div>
    </>
  );

  return (
    <section ref={section} aria-labelledby="latte-title" className={still ? 'relative' : 'relative h-[250vh] md:h-[300vh]'}>
      <div className={still ? 'relative min-h-[80svh] overflow-hidden' : 'sticky top-0 h-[100svh] overflow-hidden'}>
        {still
          ? <img src={frameSrc(set, set.n - 1)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          : <canvas ref={canvas} className="absolute inset-0 h-full w-full bg-espresso" aria-hidden />}
        {/* Celular: oscuro abajo (el texto va abajo). Computadora: oscuro a la izquierda (la taza queda a la derecha). */}
        <div className="absolute inset-0 bg-gradient-to-t from-espresso from-30% via-espresso/40 via-55% to-espresso/0 md:from-0% md:via-50% md:bg-gradient-to-r md:from-espresso/90 md:via-espresso/50 md:to-transparent" aria-hidden />
        <div className="relative h-full section flex flex-col justify-end md:justify-center pb-14 md:pb-0 pt-[var(--header-h)]">
          {text}
        </div>
        <div className="absolute bottom-0 inset-x-0 section flex items-center gap-4 pb-4 text-[11px] text-cream/60">
          <span>{t('home.latte.caption')}</span>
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
