import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Product, Promotion } from '../../types';
import { InkStrip, Shelf, Tomo, TomoHero } from './Tomo';
import { ProductGrid } from '../../components/ProductGrid';
import { ProductCardSkeleton } from '../../components/Loading';
import { EmptyState } from '../../components/EmptyState';
import { formatDate, tr } from '../../lib/format';
import { describePromotion, usePromotions } from '../../hooks/usePromotions';

export function Promotions() {
  const { t, i18n } = useTranslation();
  const { promos, products } = usePromotions();
  const lang = i18n.language;

  return (
    <Tomo accent="rosa">
      <TomoHero
        title={t('promos.title')}
        subtitle={t('promos.subtitle')}
        layers={[
          { file: 'promos-fondo.svg', prof: 0.34 },
          { file: 'promos-atras.svg', prof: 0.2 },
          { file: 'promos-maquina.svg', prof: 0.05 },
          { file: 'promos-vuelo.svg', prof: -0.12, className: 'flota80' },
        ]}
        className="portadilla-promos"
      />
      <div className="section pt-10 md:pt-14">
        {promos && promos.length > 0 && (
          <ul className={`grid gap-8 mb-16 ${promos.length > 1 ? 'lg:grid-cols-2' : 'max-w-4xl'}`}>
            {promos.map((p) => <Coupon key={p.id} promo={p} products={products ?? []} lang={lang} />)}
          </ul>
        )}
        {products === null ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : products.length ? (
          <section aria-labelledby="con-descuento">
            <Shelf id="con-descuento" title={t('promos.products')} />
            <ProductGrid products={products} />
          </section>
        ) : (
          <EmptyState title={t('promos.emptyTitle')} description={t('promos.emptyText')} action={<Link to="/carta" className="btn-primary">{t('cart.browse')}</Link>} />
        )}
      </div>
      <InkStrip words={promos?.length ? promos.map((p) => tr(p, lang)) : [t('promos.title')]} />
    </Tomo>
  );
}

/** Boleto recortable: cuánto se descuenta, en qué, hasta cuándo y el enlace a esos productos. */
function Coupon({ promo, products, lang }: { promo: Promotion; products: Product[]; lang: string }) {
  const { t } = useTranslation();
  const { target, to, days } = describePromotion(promo, products, lang);

  return (
    <li className="cupon">
      <p className="cupon-valor">{promo.kind === 'percent' ? `−${promo.value}%` : t('product.promo')}</p>
      <div className="cupon-datos">
        <h2 className="cupon-nombre">{tr(promo, lang)}</h2>
        {tr(promo, lang, 'description') && <p className="mt-1">{tr(promo, lang, 'description')}</p>}
        <p className="mt-1 text-lg font-semibold">{target ?? t('promos.wholeMenu')}</p>
        <p className="cupon-fecha">
          {t('home.until', { date: formatDate(promo.ends_at, lang, { dateStyle: 'long' }) })}
          {days > 0 && <strong className="cupon-quedan">{days === 1 ? t('promos.lastDay') : t('promos.daysLeft', { count: days })}</strong>}
        </p>
        <Link to={to} className="btn-primary btn-sm mt-4 self-start">{t('promos.see')}</Link>
      </div>
    </li>
  );
}
