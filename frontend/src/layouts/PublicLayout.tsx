import { useEffect, useRef } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { CartDrawer } from '../components/CartDrawer';
import { CookieBanner } from '../components/CookieBanner';
import { PreviewBanner } from '../components/PreviewBanner';
import { StylePreviewBar } from '../components/StylePreviewBar';
import { ScrollProgress } from '../components/ScrollProgress';
import { PageCurtain } from '../components/PageCurtain';
import { kindFor, pageVariants, TransitionKind } from '../lib/transitions';
import { useCalmMotion } from '../context/ConfigContext';
import { useTranslation } from 'react-i18next';
import { HelpWidget } from '../components/HelpWidget';
import { Spinner } from '../components/Loading';
import { useTheme } from '../themes/ThemeContext';
import { DEFAULT_THEME, THEMES } from '../themes/registry';

/** Portada a toda pantalla en cualquier estilo. Nuestra historia y Visítanos no cambian con el estilo de la web. */
const OVERLAY = ['/historia', '/visitanos', '/preguntas-frecuentes'];
const OWN_LOOK = ['/historia', '/visitanos'];

export function PublicLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const outlet = useOutlet();
  const calm = useCalmMotion();
  const { id: theme, pages, failed } = useTheme();
  const prev = useRef<string | null>(null);
  const kindRef = useRef<TransitionKind>('calm');

  // Calcula el tipo de movimiento cuando cambia la ruta (antes de pintar)
  if (prev.current !== location.pathname) {
    kindRef.current = calm || (theme && THEMES[theme].quiet) ? 'calm' : kindFor(location.pathname, prev.current);
  }
  useEffect(() => {
    prev.current = location.pathname;
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Páginas con escena de cabecera a toda pantalla: la barra flota transparente sobre la imagen.
  const section = `/${location.pathname.split('/')[1]}`;
  const overlay = [...OVERLAY, ...(theme ? THEMES[theme].overlay : ['/'])].includes(section);
  // El estilo también da el acabado de las páginas comunes (carrito, pago, cuentas): se espera a tenerlo
  const ready = !!pages || failed;
  // Y el de la barra, el pie y las ventanas. El panel no lleva esta marca: ahí no cambia nada.
  useEffect(() => {
    if (theme) document.body.dataset.estilo = theme;
    return () => { delete document.body.dataset.estilo; };
  }, [theme]);

  // Hasta tener el estilo no se pinta nada: así no se ve un instante la web con los colores de otro
  if (!ready) {
    const { cover, page } = THEMES[theme ?? DEFAULT_THEME].splash;
    return (
      <div className={`min-h-screen grid place-items-center ${overlay ? 'text-cream/60' : 'text-espresso/40'}`} style={{ background: overlay ? cover : page }}>
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] btn-primary">{t('a11y.skip')}</a>
      <ScrollProgress />
      <PageCurtain />
      <Navbar overlay={overlay} />
      <main id="contenido" className={`relative flex-1 outline-none ${overlay ? '' : 'pt-[var(--header-h)]'}`} tabIndex={-1}>
        {/* popLayout: la página nueva se monta de inmediato y la anterior sale superpuesta.
            La navegación nunca espera a que termine una animación. */}
        <AnimatePresence mode="popLayout" custom={kindRef.current} initial={false}>
          <motion.div
            key={theme && THEMES[theme].steady?.includes(section) ? section : location.pathname}
            className={theme && !OWN_LOOK.includes(section) ? theme : undefined}
            custom={kindRef.current}
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            style={{ transformOrigin: '50% 30vh' }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <CartDrawer />
      <HelpWidget />
      <CookieBanner />
      <PreviewBanner />
      <StylePreviewBar />
    </div>
  );
}
