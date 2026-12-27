// Cortina entre páginas: al navegar entre las secciones principales pasa una lámina (de chocolate o de papel, según el
// estilo de la web) con el nombre del destino y se retira. No bloquea nada: la página nueva ya está montada debajo y se puede usar enseguida.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { useCalmMotion } from '../context/ConfigContext';
import { useTheme } from '../themes/ThemeContext';
import { THEMES, type CurtainLook } from '../themes/registry';

const TITLES: Record<string, string> = {
  '/': 'nav.home', '/carta': 'nav.menu', '/promociones': 'nav.promotions', '/historia': 'nav.story',
  '/la-cafeteria': 'nav.cafe', '/visitanos': 'nav.visit', '/login': 'nav.login',
};
// Nuestra historia y Visítanos son iguales en todos los estilos; el color de las demás lo pone cada uno (themes/registry.ts)
const SHARED: Record<string, CurtainLook> = { '/historia': { tone: '#23402f' }, '/visitanos': { tone: '#4a2c1c' } };
const ease = [0.76, 0, 0.24, 1] as const;
const SHEETS = {
  chocolate: ['ellipse(120% 0% at 50% 0%)', 'ellipse(120% 130% at 50% 0%)', 'ellipse(120% 0% at 50% 100%)'], // cae y se escurre
  paper: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)', 'inset(0% 0% 100% 0%)'], // sube y sigue de largo
};

export function PageCurtain() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const calm = useCalmMotion();
  const { id: theme } = useTheme();
  const last = useRef(pathname);
  const [show, setShow] = useState<(CurtainLook & { id: number; title: string }) | null>(null);

  useEffect(() => {
    const before = `/${last.current.split('/')[1]}`;
    const now = `/${pathname.split('/')[1]}`;
    last.current = pathname;
    const look = SHARED[now] ?? (theme && THEMES[theme].curtain[now]);
    if (calm || !look || before === now) return;
    setShow({ id: Date.now(), title: t(TITLES[now]), ...look });
  }, [pathname, calm, t, theme]);
  useEffect(() => {
    if (!show) return;
    const id = window.setTimeout(() => setShow(null), 520);
    return () => window.clearTimeout(id);
  }, [show]);

  const quiet = !!theme && !!THEMES[theme].quiet;
  const [closed, open, away] = quiet ? SHEETS.paper : SHEETS.chocolate;
  const letter = quiet ? 'font-display font-light tracking-tight text-[clamp(2.4rem,6vw,5.6rem)]' : show?.ink ? 'font-cartel text-[11vw]' : 'font-display font-semibold uppercase text-[11vw]';

  return (
    <AnimatePresence>
      {show && (
        <motion.div key={show.id} aria-hidden className="fixed inset-0 z-[60] pointer-events-none flex items-center justify-center overflow-hidden text-cream"
          style={{ background: show.tone }}
          initial={{ clipPath: closed }} animate={{ clipPath: open }} exit={{ clipPath: away }}
          transition={{ duration: 0.5, ease }}>
          <motion.p className={`${letter} text-center leading-none`} style={show.ink ? { textShadow: `0.05em 0.055em 0 ${show.ink}`, skewX: -6 } : undefined} initial={{ y: quiet ? 26 : 70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: quiet ? -26 : -60, opacity: 0 }} transition={{ duration: 0.38, delay: 0.1 }}>
            {show.title}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
