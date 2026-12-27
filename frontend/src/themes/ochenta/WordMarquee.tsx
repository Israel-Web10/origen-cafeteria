// Tres franjas de palabras gigantes que avanzan con el desplazamiento de la página, en sentidos alternos.
import { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '../../context/ConfigContext';

export function WordMarquee({ rows }: { rows: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const calm = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  return (
    <section ref={ref} className="marquesina80" aria-label={rows.join('. ')}>
      <div aria-hidden className="-rotate-2 scale-105">
        {rows.map((r, i) => <Row key={i} text={r} progress={p} dir={i % 2 ? 1 : -1} outline={i % 2 === 1} still={calm} />)}
      </div>
    </section>
  );
}

function Row({ text, progress, dir, outline, still }: { text: string; progress: MotionValue<number>; dir: number; outline: boolean; still: boolean }) {
  const x = useTransform(progress, [0, 1], dir < 0 ? ['0%', '-32%'] : ['-32%', '0%']);
  return (
    <div className="marquesina80-banda">
      <motion.p style={still ? undefined : { x }} className={`marquesina80-texto ${outline ? 'marquesina80-hueca' : ''}`}>
        {Array.from({ length: 5 }, (_, k) => <span key={k}>{text}<b>★</b></span>)}
      </motion.p>
    </div>
  );
}
