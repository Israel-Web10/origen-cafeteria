// Video que avanza con el desplazamiento: cuadros sueltos dibujados en un canvas.
// Los cuadros salen de un video con scripts/video-frames.mjs (d = computadora 960×540, m = celular 540×720). Se
// descargan solo al acercarse la sección: primero unos pocos repartidos y luego el resto.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useCalmMotion } from '../context/ConfigContext';

export interface FrameSet { n: number; dir: string }
export interface SequenceFrames { desktop: FrameSet; mobile: FrameSet }
export const frameSrc = (set: FrameSet, i: number) => `${set.dir}${String(i + 1).padStart(2, '0')}.webp`;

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

/** Con "modo ligero", movimiento reducido, ahorro de datos o conexión 2G/3G: `still` = mostrar una foto fija. */
export function useFrameSequence(frames: SequenceFrames, section: RefObject<HTMLElement>, paint: (g: CanvasRenderingContext2D, img: HTMLImageElement, mobile: boolean) => void) {
  const calm = useCalmMotion();
  const [mobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [still] = useState(() => calm || slowNetwork());
  const set = mobile ? frames.mobile : frames.desktop;
  const canvas = useRef<HTMLCanvasElement>(null);
  const loaded = useRef<(HTMLImageElement | null)[]>([]);
  const wanted = useRef(0);
  const drawn = useRef(-1);
  const painter = useRef(paint);
  painter.current = paint;

  // Dibuja el cuadro pedido o, si aún no llegó, el más cercano ya descargado
  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const list = loaded.current;
    let idx = -1;
    for (let d = 0; d < set.n && idx < 0; d++) {
      if (list[wanted.current - d]) idx = wanted.current - d;
      else if (list[wanted.current + d]) idx = wanted.current + d;
    }
    if (idx < 0 || idx === drawn.current) return;
    const g = c.getContext('2d');
    if (!g) return;
    painter.current(g, list[idx]!, mobile);
    drawn.current = idx;
  }, [set, mobile]);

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
          loaded.current[i] = img;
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
  }, [still, set, draw, section]);

  /** p de 0 (primer cuadro) a 1 (último) */
  const show = useCallback((p: number) => {
    wanted.current = Math.round(Math.min(1, Math.max(0, p)) * (set.n - 1));
    requestAnimationFrame(draw);
  }, [set, draw]);

  return { canvas, still, mobile, set, show };
}

/** Dibuja la foto llenando el canvas, como object-fit: cover. */
export function paintCover(g: CanvasRenderingContext2D, img: HTMLImageElement) {
  const { width, height } = g.canvas;
  const s = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const [w, h] = [img.naturalWidth * s, img.naturalHeight * s];
  g.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}
