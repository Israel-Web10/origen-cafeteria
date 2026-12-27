// Piezas que comparten las páginas del estilo elegante.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMotionValueEvent, useScroll } from 'framer-motion';
import type { Product, Promotion } from '../../types';
import { ProductQuickView } from '../../components/ProductCard';
import { LogoMark } from '../../components/Brand';
import { assetUrl } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useCalmMotion, useConfig } from '../../context/ConfigContext';
import { frameSrc, paintCover, useFrameSequence, type SequenceFrames } from '../../hooks/useFrameSequence';
import { describePromotion } from '../../hooks/usePromotions';
import { flyToCart } from '../../lib/flyToCart';
import { formatDate, tr } from '../../lib/format';
import { openStatus, parseHours } from '../../lib/hours';

/** Las tabletas tienen aquí sus propias fotos, sobre el papel de cada funda. Las fotos que sube el gerente pasan tal cual. */
export const photo = (url?: string | null) => assetUrl(url)?.replace('/media/menu/tableta-', '/media/elegante/tableta-');

/** Descuento como se escribe en cada idioma: "−10 %" en español y francés, "−10%" en inglés */
const percent = (value: number, lang: string) => `−${new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100)}`;
export function promoText(promo: NonNullable<Product['promotion']>, lang: string) {
  return promo.kind === 'percent' ? `${tr(promo, lang)}, ${percent(promo.value, lang)}` : tr(promo, lang);
}

export function useOpenStatus() {
  const { settings } = useConfig();
  return openStatus(parseHours(settings.opening_hours), settings.timezone);
}

/** "Abierto hasta las 20:00" / "Abre el domingo a las 08:00" */
export function useOpenText() {
  const { t, i18n } = useTranslation();
  const { settings } = useConfig();
  const { open, closesAt, opensAt, opensDay } = useOpenStatus();
  if (open) return t('hours.openUntil', { time: closesAt });
  if (!opensAt || !opensDay) return t('hours.closed');
  const today = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone || 'America/Toronto', weekday: 'short' }).format(new Date()).toLowerCase();
  if (today === opensDay) return t('hours.opensToday', { time: opensAt });
  const day = t(`days.${opensDay}`);
  return t('hours.opensOn', { day: i18n.language === 'en' ? day : day.toLocaleLowerCase(i18n.language), time: opensAt });
}

export function Price({ product, className = '' }: { product: Product; className?: string }) {
  const { money, displayMoney, activeRate } = useConfig();
  const lower = product.final_price_cents < product.price_cents;
  return (
    <span className={`cifra whitespace-nowrap ${className}`}>
      {lower && <s className="mr-2 text-charcoal/65">{money(product.price_cents)}</s>}
      {money(product.final_price_cents)}
      {activeRate && <span className="block text-xs text-charcoal/75">{displayMoney(product.final_price_cents)}</span>}
    </span>
  );
}

/** Lo que hay que saber de un producto antes de elegirlo: promoción, novedad o pocas unidades. Una sola línea. */
function note(product: Product, t: (k: string, o?: Record<string, unknown>) => string, lang: string) {
  if (!product.purchasable) return t('product.unavailable');
  if (product.promotion) return promoText(product.promotion, lang);
  if (product.stock !== null && product.stock > 0 && product.stock <= 5) return t('product.lowStock', { count: product.stock });
  return product.is_new ? t('product.new') : '';
}

/** Un producto: foto grande sin marco, nombre y precio en la misma línea. */
export function Tile({ product, description = false }: { product: Product; description?: boolean }) {
  const { t, i18n } = useTranslation();
  const { add, openDrawer } = useCart();
  const { notify } = useToast();
  const calm = useCalmMotion();
  const [quick, setQuick] = useState(false);
  const visual = useRef<HTMLButtonElement>(null);
  const lang = i18n.language;
  const name = tr(product, lang);
  const options = product.variants.some((v) => v.active);
  const extra = note(product, t, lang);

  const order = () => {
    if (options) { setQuick(true); return; }
    add(product, null, 1);
    if (visual.current) flyToCart(visual.current, photo(product.image_url), calm);
    notify(t('cart.added', { name }), 'success', { label: t('cart.view'), onClick: openDrawer });
  };

  return (
    <article className="pieza">
      <button ref={visual} className="pieza-foto" onClick={() => setQuick(true)} aria-label={t('product.quickView', { name })}>
        {product.image_url
          ? <img src={photo(product.image_url)} alt="" loading="lazy" decoding="async" className={product.purchasable ? '' : 'opacity-50'} />
          : <LogoMark className="w-14 h-14 opacity-40" />}
      </button>
      <div className="pieza-nombre">
        <div>
          <h3 className="t3"><Link to={`/producto/${product.slug}`} className="hover:underline underline-offset-4 decoration-1">{name}</Link></h3>
          <Price product={product} />
        </div>
      </div>
      {description && product.description && <p className="mt-1.5 text-[0.95rem] leading-relaxed text-charcoal/85 line-clamp-2 max-sm:hidden">{tr(product, lang, 'description')}</p>}
      {extra && <p className="mt-1.5 text-[0.9rem] text-gold-dark">{extra}</p>}
      <button className="enlace mt-1.5 text-[0.95rem] text-espresso" disabled={!product.purchasable} onClick={order} aria-label={`${options ? t('product.choose') : t('product.add')}: ${name}`}>
        {options ? t('product.choose') : t('product.add')}
      </button>
      <ProductQuickView product={product} open={quick} onClose={() => setQuick(false)} />
    </article>
  );
}

export function TileSkeleton() {
  return <div aria-hidden><div className="skeleton aspect-[5/4] !rounded-none" /><div className="skeleton h-5 w-2/3 mt-4" /></div>;
}

/** Una promoción, compuesta como la etiqueta de una tableta. */
export function PromoLabel({ promo, products, action }: { promo: Promotion; products: Product[]; action?: { to: string; label: string } }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { target, to, days } = describePromotion(promo, products, lang);
  const text = tr(promo, lang, 'description');
  return (
    <article className="etiqueta">
      <div className="marco" aria-hidden />
      <h2 className="t2">{tr(promo, lang)}</h2>
      <p className="etiqueta-valor cifra">{promo.kind === 'percent' ? percent(promo.value, lang) : t('product.promo')}</p>
      <p className="entrada">{target ?? t('promos.wholeMenu')}</p>
      {text && <p className="mt-2 max-w-[34em]">{text}</p>}
      <p className="mt-3 text-cream/80">
        {t('home.until', { date: formatDate(promo.ends_at, lang, { day: 'numeric', month: 'long' }) }).replace(/^./, (c) => c.toUpperCase())}
        {days > 0 && days <= 7 && `. ${days === 1 ? t('promos.lastDay') : t('promos.daysLeft', { count: days })}`}
      </p>
      <Link to={action?.to ?? to} className="boton-claro mt-7">{action?.label ?? t('promos.see')}</Link>
    </article>
  );
}

/** Video corto que avanza mientras la sección pasa por la pantalla, sin detener la página. */
export function FrameStrip({ frames, className = '' }: { frames: SequenceFrames; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { canvas, still, set, show } = useFrameSequence(frames, box, paintCover);
  const { scrollYProgress } = useScroll({ target: box, offset: ['start 0.8', 'end 0.55'] });
  useMotionValueEvent(scrollYProgress, 'change', (p) => { if (!still) show(p); });
  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      <img src={frameSrc(set, still ? set.n - 1 : 0)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      {!still && <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />}
    </div>
  );
}
