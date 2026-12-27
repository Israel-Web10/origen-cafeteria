// "Del cafetal a la taza": relato guiado por el scroll. La sección queda fija mientras
// el visitante baja; el texto avanza por etapas y la lámina de fondo cambia con un fundido.
// Con movimiento reducido se muestra como una cuadrícula estática.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useCalmMotion } from '../../context/ConfigContext';

// Láminas propias en cel shading (el asunto va a la derecha; el texto ocupa la viñeta de la izquierda)
const STEPS = [
  { key: 'grow', img: '/media/anime/viaje-cafetal.svg' },
  { key: 'harvest', img: '/media/anime/viaje-cosecha.svg' },
  { key: 'roast', img: '/media/anime/viaje-tostado.svg' },
  { key: 'cup', img: '/media/anime/viaje-taza.svg' },
] as const;

// Con movimiento reducido no se monta el relato con scroll (ni su seguimiento del scroll)
export function CoffeeJourney() {
  const calm = useCalmMotion();
  return calm ? <JourneyStatic /> : <JourneyScroll />;
}

function JourneyHeading() {
  const { t } = useTranslation();
  return (
    <>
      <p className="eyebrow ep !text-gold-light mb-3">{t('home.journey.eyebrow')}</p>
      <h2 id="journey-title" className="titular titular-tinta titular-medio mb-4 md:mb-9">{t('home.journey.title')}</h2>
    </>
  );
}

function JourneyStatic() {
  const { t } = useTranslation();
  return (
      <section className="franja80 franja80-indigo py-16 md:py-24" aria-labelledby="journey-title">
        <div className="section">
          <JourneyHeading />
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.key} className="rounded-card overflow-hidden bg-cream">
                <img src={s.img} alt="" loading="lazy" className="w-full aspect-[4/3] object-cover object-[78%_50%] border-b-4 border-[var(--tinta)]" />
                <div className="p-4"><p className="font-mono text-gold-dark text-sm">0{i + 1}</p><h3 className="text-xl text-espresso">{t(`home.journey.${s.key}.title`)}</h3><p className="text-charcoal/85 text-sm mt-1">{t(`home.journey.${s.key}.text`)}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
}

function JourneyScroll() {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const line = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length)))));
  return (
    <section ref={ref} className="relative bg-espresso border-t-[5px] border-[var(--tinta)]" style={{ height: `${STEPS.length * 75}vh` }} aria-labelledby="journey-title">
      <div className="sticky top-0 h-[100svh] overflow-hidden text-cream">
        {STEPS.map((s, i) => (
          <motion.img
            key={s.key} src={s.img} alt="" aria-hidden loading="lazy"
            className="absolute inset-x-0 top-0 w-full h-[62%] md:h-full object-cover object-[78%_40%] md:object-center"
            initial={false}
            animate={{ opacity: i === active ? 1 : 0, scale: i === active ? 1 : 1.08 }}
            transition={{ duration: 1.1, ease: [0.22, 0.8, 0.2, 1] }}
          />
        ))}
        <div className="corte80" aria-hidden />
        <div className="relative section h-full flex items-end md:items-center pb-8 md:pb-0 md:pt-[var(--header-h)]">
          <div className="w-full md:max-w-[min(26rem,34vw)]">
            <JourneyHeading />
            <div className="flex gap-6">
              {/* Línea de progreso del relato */}
              <div className="relative w-1.5 shrink-0 bg-cream/20" aria-hidden>
                <motion.div className="absolute inset-x-0 top-0 h-full bg-gold origin-top" style={{ scaleY: line }} />
              </div>
              <div className="min-h-[15.5rem] md:min-h-[21rem] flex flex-col items-start">
                <AnimatePresence mode="wait">
                  <motion.div key={active} initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -28 }} transition={{ duration: 0.45 }}>
                    <p className="font-mono text-gold-light text-sm mb-2">0{active + 1} / 0{STEPS.length}</p>
                    <h3 className="text-2xl md:text-4xl leading-tight text-gold mb-2 md:mb-3">{t(`home.journey.${STEPS[active].key}.title`)}</h3>
                    <p className="text-cream/90 md:text-lg">{t(`home.journey.${STEPS[active].key}.text`)}</p>
                  </motion.div>
                </AnimatePresence>
                <ol className="flex gap-2 mt-auto pt-4" aria-label={t('home.journey.title')}>
                  {STEPS.map((s, i) => (
                    <li key={s.key} aria-current={i === active ? 'step' : undefined}
                      className={`h-2 transition-all duration-500 ${i === active ? 'w-10 bg-gold' : 'w-4 bg-cream/25'}`}>
                      <span className="sr-only">{t(`home.journey.${s.key}.title`)}</span>
                    </li>
                  ))}
                </ol>
                <Link to="/historia" className="btn-gold mt-4 md:mt-6 inline-flex">{t('home.journey.cta')}</Link>
              </div>
            </div>
          </div>
        </div>
        <p className="absolute bottom-3 right-24 text-[11px] text-cream bg-[var(--tinta)] px-2 py-0.5 max-md:hidden">{t('home.illustrativeShort')}</p>
      </div>
    </section>
  );
}
