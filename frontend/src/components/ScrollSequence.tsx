// Sección fija con un video que avanza con el desplazamiento (secuencia de cuadros en un canvas, como las páginas de
// producto de Apple o la web de cafetería de referencia). Dos formas:
//   mode="fill": el título empieza apagado y se enciende línea por línea; al final aparecen el texto y los botones.
//   mode="hero": portada de página. Todo se ve desde el inicio; al bajar, el video avanza y el texto se retira
//                línea por línea (de abajo hacia arriba) para dejar la escena sola antes del contenido.
//
// La descarga y el dibujo de los cuadros están en hooks/useFrameSequence.ts. Con "modo ligero", movimiento reducido,
// ahorro de datos o conexión 2G/3G se muestra el último cuadro fijo con el mismo texto.
import { useCallback, useRef, type ReactNode } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { frameSrc, paintCover, useFrameSequence, type SequenceFrames } from '../hooks/useFrameSequence';

export type { SequenceFrames };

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
  const section = useRef<HTMLElement>(null);
  const paint = useCallback((g: CanvasRenderingContext2D, img: HTMLImageElement, mobile: boolean) => {
    if (!mobile) { paintCover(g, img); return; }
    // Celular: el cuadro entero a lo ancho, arriba; el texto va abajo sobre el fondo oscuro
    const { width, height } = g.canvas;
    const h = img.naturalHeight * (width / img.naturalWidth);
    g.fillStyle = backdrop;
    g.fillRect(0, 0, width, height);
    g.drawImage(img, 0, Math.max(0, (height - h) * 0.12), width, h);
  }, [backdrop]);
  const { canvas, still, mobile, set, show } = useFrameSequence(framesConfig, section, paint);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    onProgress?.(p);
    if (!still) show(p);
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
