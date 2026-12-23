// Cortina de chocolate entre páginas: al navegar entre las secciones principales cae una lámina con el nombre del
// destino y se retira. No bloquea nada: la página nueva ya está montada debajo y se puede usar enseguida.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { useCalmMotion } from '../context/ConfigContext';

const TITLES: Record<string, { key: string; tone: string }> = {
  '/': { key: 'nav.home', tone: '#3d1f12' },
  '/carta': { key: 'nav.menu', tone: '#7b4526' },
  '/promociones': { key: 'nav.promotions', tone: '#7d2b3d' },
  '/historia': { key: 'nav.story', tone: '#23402f' },
  '/la-cafeteria': { key: 'nav.cafe', tone: '#8f4d22' },
  '/visitanos': { key: 'nav.visit', tone: '#4a2c1c' },
  '/login': { key: 'nav.login', tone: '#1c0e08' },
};
const ease = [0.76, 0, 0.24, 1] as const;

export function PageCurtain() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const calm = useCalmMotion();
  const last = useRef(pathname);
  const [show, setShow] = useState<{ id: number; title: string; tone: string } | null>(null);

  useEffect(() => {
    const before = `/${last.current.split('/')[1]}`;
    const now = `/${pathname.split('/')[1]}`;
    last.current = pathname;
    const page = TITLES[now];
    if (calm || !page || before === now) return;
    setShow({ id: Date.now(), title: t(page.key), tone: page.tone });
    const id = window.setTimeout(() => setShow(null), 520);
    return () => window.clearTimeout(id);
  }, [pathname, calm, t]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div key={show.id} aria-hidden className="fixed inset-0 z-[60] pointer-events-none flex items-center justify-center overflow-hidden text-cream"
          style={{ background: show.tone }}
          initial={{ clipPath: 'ellipse(120% 0% at 50% 0%)' }} animate={{ clipPath: 'ellipse(120% 130% at 50% 0%)' }} exit={{ clipPath: 'ellipse(120% 0% at 50% 100%)' }}
          transition={{ duration: 0.5, ease }}>
          <motion.p className="font-display font-semibold uppercase text-center leading-none text-[11vw]" initial={{ y: 70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -60, opacity: 0 }} transition={{ duration: 0.38, delay: 0.1 }}>
            {show.title}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
