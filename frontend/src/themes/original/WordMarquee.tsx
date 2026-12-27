// Tres filas de palabras gigantes que avanzan con el desplazamiento de la página, en sentidos alternos.
import { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '../../context/ConfigContext';

export function WordMarquee({ rows }: { rows: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const calm = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  return (
    <section ref={ref} className="relative overflow-hidden bg-espresso py-10 md:py-16 text-cream" aria-label={rows.join('. ')}>
      <div aria-hidden className="space-y-1 md:space-y-2 -rotate-2 scale-105">
        {rows.map((r, i) => <Row key={i} text={r} progress={p} dir={i % 2 ? 1 : -1} outline={i % 2 === 1} still={calm} />)}
      </div>
    </section>
  );
}

function Row({ text, progress, dir, outline, still }: { text: string; progress: MotionValue<number>; dir: number; outline: boolean; still: boolean }) {
  const x = useTransform(progress, [0, 1], dir < 0 ? ['0%', '-32%'] : ['-32%', '0%']);
  return (
    <motion.p style={still ? undefined : { x }} className={`w-max whitespace-nowrap font-display font-semibold uppercase leading-[1.05] text-[13vw] md:text-[7.5vw] ${outline ? 'text-outline' : ''}`}>
      {Array.from({ length: 5 }, (_, k) => <span key={k}>{text}<span className="mx-[0.25em] text-gold">✦</span></span>)}
    </motion.p>
  );
}
