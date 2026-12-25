// Páginas interiores con el estilo del inicio, más calmado: como el tomo impreso de la serie. Tinta negra sobre papel
// crema y UN solo color por página (accent). Lo usan Carta, Producto, Promociones y Nuestro local; la hoja de estilo
// es styles/tomo.css y todo cuelga de .tomo80, así que las demás páginas no cambian.
// Los dibujos son propios: frontend/public/media/anime/tomo/ (ver docs/RECURSOS-Y-LICENCIAS.md).
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useIsPresent } from 'framer-motion';
import { useCalmMotion } from '../../context/ConfigContext';
import { GlitchTitle } from './GlitchTitle';
import { VhsOverlay } from './VhsOverlay';
import '../../styles/anime.css';
import '../../styles/tomo.css';

export type Accent = 'naranja' | 'rosa' | 'turquesa';
export const TOMO_DIR = '/media/anime/tomo/';

/* ---------- Colores de lo que vive fuera de la página (encabezado, pie, ventanas, carrito) ---------- */
// Al cambiar de página, la nueva se monta antes de que la anterior termine de salir: manda siempre la última que entró.
let open: { accent: Accent }[] = [];
function paint() {
  const last = open[open.length - 1];
  document.body.classList.toggle('tomo-tonos', !!last);
  if (last) document.body.dataset.acento = last.accent; else delete document.body.dataset.acento;
}

export function Tomo({ accent, className = '', children }: { accent: Accent; className?: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const me = { accent };
    open.push(me);
    paint();
    return () => { open = open.filter((x) => x !== me); paint(); };
  }, [accent]);
  return (
    <div className={`tomo80 ${className}`} data-acento={accent}>
      {children}
      <VhsOverlay soft />
    </div>
  );
}

/** Marca el elemento con data-lejos mientras no está en pantalla: sus animaciones descansan (styles/anime.css). */
function useRest<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute('data-lejos', !e.isIntersecting), { rootMargin: '80px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/* ---------- Título en renglones parejos ---------- */
/** Reparte las palabras en hasta `max` renglones de unas `target` letras, buscando que el más largo sea lo más corto posible. */
export function evenLines(text: string, target = 11, max = 2): string[] {
  const words = text.trim().split(/\s+/);
  const n = Math.min(max, words.length, Math.ceil(text.length / target));
  if (n < 2) return [text.trim()];
  let best: string[] = [];
  let width = Infinity;
  const cut = (from: number, left: number, lines: string[]) => {
    if (left === 1) {
      const all = [...lines, words.slice(from).join(' ')];
      const w = Math.max(...all.map((l) => l.length));
      if (w < width) { width = w; best = all; }
      return;
    }
    for (let i = from + 1; i <= words.length - left + 1; i++) cut(i, left - 1, [...lines, words.slice(from, i).join(' ')]);
  };
  cut(0, n, []);
  return best;
}

export function TomoTitle({ text, target, max, className = '' }: { text: string; target?: number; max?: number; className?: string }) {
  const lines = evenLines(text, target, max);
  // La letra se ajusta al renglón más largo: un título más largo escrito desde el panel también cabe
  return <GlitchTitle text={text} lines={lines} className={className} style={{ '--largo': Math.max(...lines.map((l) => l.length), 5) } as CSSProperties} />;
}

/* ---------- Portada: papel con el título y un cuadro dibujado por capas ---------- */
export interface Layer { file?: string; prof: number; className?: string; children?: ReactNode }

/** Escenas de 1600×1000. prof: cuánto se queda atrás al bajar (0 = va con la página; negativo = la adelanta). waiting: aún no se sabe el título. */
export function TomoHero({ title, subtitle, back, layers, className = '', waiting = false, children }: {
  title: string; subtitle?: string; back?: { to: string; label: string }; layers: Layer[]; className?: string; waiting?: boolean; children?: ReactNode;
}) {
  const ref = useRest<HTMLElement>();
  const calm = useCalmMotion();
  const present = useIsPresent(); // al salir de la página se suelta la rueda enseguida, para no arrastrar a la siguiente

  // GSAP y Lenis se descargan aparte, y solo si hay movimiento
  useEffect(() => {
    if (calm || !present || !ref.current) return;
    const hero = ref.current;
    let stop: (() => void) | undefined;
    let gone = false;
    import('../../lib/animeScroll').then((m) => { if (!gone) stop = m.startAnimeScroll(hero); }).catch(() => { /* sin capas en movimiento: se ve igual */ });
    return () => { gone = true; stop?.(); };
  }, [calm, present, ref]);

  return (
    <section ref={ref} className={`portadilla ${waiting ? 'portadilla-espera' : ''} ${className}`} aria-busy={waiting || undefined}>
      <div className="portadilla-cuadro" aria-hidden="true">
        <div className="portadilla-lienzo">
          {layers.map((l, i) => (
            <div key={l.file ?? i} className="portadilla-capa" data-prof={l.prof}>
              <div className={`portadilla-lamina ${l.className ?? ''}`}>
                {l.file && <img src={TOMO_DIR + l.file} alt="" decoding="async" draggable={false} />}
                {l.children}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="section portadilla-caja">
        <div className="portadilla-texto">
          {back && <Link to={back.to} className="portadilla-volver"><span aria-hidden="true">←</span> {back.label}</Link>}
          <TomoTitle text={title} />
          {subtitle && <p className="portadilla-bajada">{subtitle}</p>}
          {children}
        </div>
      </div>
    </section>
  );
}

/** Dos hilos de vapor sobre una taza dibujada (posición en % de la lámina). */
export function Steam({ x, y, w = 5 }: { x: number; y: number; w?: number }) {
  return (
    <span className="vapor80" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%` }}>
      {['M14 92C2 74 26 62 14 44S24 18 13 4', 'M34 92C22 72 46 60 34 40S44 20 35 10'].map((d, i) => (
        <i key={i} style={{ animationDelay: `${i * -1.5}s` }}>
          <svg viewBox="0 0 48 96"><path d={d} fill="none" stroke="#140a26" strokeWidth="11" strokeLinecap="round" /><path d={d} fill="none" stroke="#fffaf0" strokeWidth="5.5" strokeLinecap="round" /></svg>
        </i>
      ))}
    </span>
  );
}

// Las categorías de la carta tienen su propio dibujo; una nueva, creada desde el panel, lleva los granos de café
const DRAWN = ['cafes', 'tabletas', 'chocolate-y-cacao', 'bebidas-frias', 'reposteria', 'desayunos'];
export const categoryArt = (slug?: string) => `v-${slug && DRAWN.includes(slug) ? slug : 'grano'}.svg`;

/** Título de sección apoyado en el mostrador: la línea de tinta es el borde y el dibujo está parado encima. */
export function Shelf({ id, title, art, children }: { id: string; title: string; art?: string; children?: ReactNode }) {
  return (
    <div className="mostrador">
      {art && <img src={TOMO_DIR + art} alt="" className="mostrador-dibujo" loading="lazy" decoding="async" draggable={false} />}
      <h2 id={id} className="mostrador-titulo">{title}</h2>
      {children}
    </div>
  );
}

/** Cinta inclinada con palabras, en tinta: cierra la página antes del pie. */
export function InkStrip({ words }: { words: string[] }) {
  const ref = useRest<HTMLDivElement>();
  if (!words.length) return null;
  const run = Array.from({ length: Math.max(2, Math.ceil(14 / words.length)) }, () => words).flat();
  return (
    <div ref={ref} className="cinta80 cinta-tomo" aria-hidden="true">
      <div className="cinta80-pista">
        {[0, 1].map((k) => <p key={k}>{run.map((w, i) => <span key={i}>{w}<b>☆</b></span>)}</p>)}
      </div>
    </div>
  );
}
