// Portada: la tableta sobre el papel de su propia funda y, al lado, lo que es ORIGEN. Al bajar, la tableta se abre,
// se parte y se reparte; los textos se quedan quietos y se relevan.
// Los sabores son los productos reales de la categoría "tabletas" (nombre, precio y existencias de la carta).
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion';
import type { Product } from '../../types';
import type { BarHandle } from './BarStage';
import { flavourFor } from '../../lib/flavours';
import { wants3D } from '../../lib/wants3D';
import { flyToCart } from '../../lib/flyToCart';
import { tr } from '../../lib/format';
import { useCart } from '../../context/CartContext';
import { useCalmMotion, useConfig } from '../../context/ConfigContext';
import { useOpenText } from './parts';
import { FINE, PAPER } from './paper';

const BarStage = lazy(() => import('./BarStage'));

/** El título, una frase por línea: "Chocolate de verdad." / "Café de origen." */
const sentences = (text: string) => text.split(/(?<=[.!?…])\s+/).filter(Boolean);

/** Texto que acompaña a un momento de la tableta. Los que no tocan están ocultos a la vista, no a los lectores de pantalla. */
function Moment({ at, progress, onReach, className = '', children }: { at: number; progress: MotionValue<number>; onReach: (at: number) => void; className?: string; children: ReactNode }) {
  const opacity = useTransform(progress, [at - 0.4, at - 0.18, at + 0.2, at + 0.42], [0, 1, 1, 0]);
  const y = useTransform(progress, (p) => (at - p) * 70);
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? 'auto' : 'none'));
  // Con el teclado se puede llegar a un enlace que aún no se ve: la página va hasta él
  return (
    <motion.div className={`momento ${className}`} style={{ opacity, y, pointerEvents }} onFocus={() => { if (Math.abs(progress.get() - at) > 0.3) onReach(at); }}>
      {children}
    </motion.div>
  );
}

export function Cover({ bars }: { bars: Product[] | null }) {
  const { t, i18n } = useTranslation();
  const { settings, money } = useConfig();
  const { add, openDrawer } = useCart();
  const calm = useCalmMotion();
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [can3D, setCan3D] = useState(wants3D);
  const wrap = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const stage = useRef<BarHandle>(null);
  const show3D = can3D && !calm;

  const names = (bars ?? []).map((b, i) => flavourFor(`${b.name} ${b.image_url ?? ''}`, i));
  const bar = bars?.[index];
  const flavour = FINE[names[index]?.id ?? 'cacao'];
  const lang = i18n.language;
  const title = settings[`hero_title_${lang}`] || settings.hero_title_es || t('home.heroTitle');
  const subtitle = settings[`hero_subtitle_${lang}`] || settings.hero_subtitle_es || '';
  const openText = useOpenText();
  const paper = PAPER[flavour.id];

  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] });
  const progress = useTransform(scrollYProgress, [0, 1], [0, 3]);
  useMotionValueEvent(progress, 'change', (p) => stage.current?.setProgress(p));
  const reach = (at: number) => {
    const el = wrap.current;
    if (el) window.scrollTo({ top: el.offsetTop + (at / 3) * (el.offsetHeight - window.innerHeight) });
  };

  // En el celular la tableta asoma justo debajo del texto, mida lo que mida (--bajo: dónde termina)
  useLayoutEffect(() => {
    const text = intro.current!;
    const measure = () => frame.current?.style.setProperty('--bajo', `${(text.offsetParent as HTMLElement).offsetTop + text.offsetTop + text.offsetHeight}px`);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(text);
    return () => ro.disconnect();
  }, [calm]);

  // El encabezado y la barra del navegador del celular toman el color del papel mientras dura la portada
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    if (meta) meta.content = paper;
    document.documentElement.style.setProperty('--pagina', paper);
    return () => { if (meta && before) meta.content = before; document.documentElement.style.removeProperty('--pagina'); };
  }, [paper]);

  const steps = [1, 2, 3].map((n) => ({ title: t(`chocolate.step${n}.title`), text: t(`chocolate.step${n}.text`) }));
  const available = bar && bar.available !== false;

  const flavours = bar && (
    <div className="mt-7 lg:mt-0">
      <p className="hidden lg:flex items-baseline gap-x-4 gap-y-1 flex-wrap" aria-live="polite">
        <Link to={`/producto/${bar.slug}`} className="t3">{tr(bar, lang)}</Link>
        <span className="cifra text-[1.05rem] text-cream/85">{money(bar.final_price_cents)}</span>
        {available && !bar.variants.some((v) => v.active) && (
          <button className="enlace text-[0.95rem]" onClick={(e) => { add(bar, null, 1); if (!flyToCart(e.currentTarget, undefined, calm)) openDrawer(); }}>{t('product.add')}</button>
        )}
      </p>
      <div className="lg:mt-3 flex flex-wrap gap-x-5" role="group" aria-label={t('chocolate.choose')}>
        {bars!.map((b, i) => (
          <button key={b.id} className="sabor" aria-pressed={i === index} onClick={() => setIndex(i)}>{t(`chocolate.words.${names[i].id}`)}</button>
        ))}
      </div>
    </div>
  );

  const first = (
    <>
      <div ref={intro} className="lg:flex-1 lg:flex lg:flex-col lg:justify-center pt-7 lg:pt-6">
        <h1 className="t1 text-cream">{sentences(title).map((s) => <span key={s} className="block">{s}</span>)}</h1>
        {subtitle && <p className="entrada mt-5 lg:mt-6 max-w-[27em] text-cream/85">{subtitle}</p>}
        <div className="mt-7 lg:mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link to="/carta" className="boton-claro">{t('home.ctaMenu')}</Link>
          <Link to="/visitanos" className="enlace">{t('home.ctaVisit')}</Link>
        </div>
        <div className="lg:hidden">{flavours}</div>
      </div>
      <div className="max-lg:hidden pb-[clamp(2.6rem,6.5vh,4rem)] flex flex-wrap items-end gap-x-14 gap-y-5">
        {flavours}
        <p className="text-[0.95rem] text-cream/80 leading-relaxed">
          {openText}
          {settings.address && <><br />{settings.address}</>}
        </p>
      </div>
    </>
  );

  return (
    <section ref={wrap} data-portada className={`portada-e ${calm ? 'quieta' : ''}`} style={{ '--pagina': paper } as React.CSSProperties} aria-label={t('home.heroLabel')}>
      <div ref={frame} className="fija">
        <div className="marco" aria-hidden />
        {/* La foto se ve desde el primer instante. La escena en 3D empieza en su misma postura y la releva; sin 3D, se queda. */}
        <img ref={still} src={`/media/elegante/portada-${flavour.id}.webp`} width={820} height={1158} alt="" className="foto" data-oculta={(show3D && ready) || undefined} />
        {show3D && (
          <Suspense fallback={null}>
            <BarStage ref={stage} photo={still} above={intro} flavour={flavour} title={t(`chocolate.words.${flavour.id}`)} onReady={() => setReady(true)} onFail={() => setCan3D(false)}
              className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`} />
          </Suspense>
        )}
        {calm ? <div className="momento caja inicio">{first}</div> : (
          <>
            <Moment at={0} progress={progress} onReach={reach} className="caja inicio">{first}</Moment>
            {steps.map((s, i) => (
              <Moment key={s.title} at={i + 1} progress={progress} onReach={reach} className="caja paso">
                <div className="lg:max-w-[33rem]">
                  <h2 className="t2 text-cream">{s.title}</h2>
                  <p className="entrada mt-4 lg:mt-5 text-cream/85">{s.text}</p>
                  {i === 2 && <Link to="/carta/tabletas" className="boton-claro mt-6 lg:mt-8">{t('chocolate.cta')}</Link>}
                </div>
              </Moment>
            ))}
          </>
        )}
      </div>
      {calm && (
        <div className="caja grid gap-8 md:grid-cols-3 pb-16">
          {steps.map((s) => <div key={s.title}><h2 className="t3 text-cream">{s.title}</h2><p className="mt-2 text-cream/85">{s.text}</p></div>)}
          <Link to="/carta/tabletas" className="boton-claro md:col-span-3 md:justify-self-start">{t('chocolate.cta')}</Link>
        </div>
      )}
    </section>
  );
}
