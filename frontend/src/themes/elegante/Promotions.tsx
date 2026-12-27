// Promociones: cada una compuesta como la etiqueta de una tableta y, debajo, los productos que entran.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePromotions } from '../../hooks/usePromotions';
import { EmptyState } from '../../components/EmptyState';
import { PromoLabel, TileSkeleton } from './parts';
import { TileGrid } from './Menu';
import { Escena } from './objetos/Escena';

export function Promotions() {
  const { t } = useTranslation();
  const { promos, products } = usePromotions();
  return (
    <div className="caja">
      <header className="cabeza con-objeto">
        <div>
          <h1 className="t1">{t('promos.title')}</h1>
          <p className="entrada mt-4 max-w-[34em]">{t('promos.subtitle')}</p>
        </div>
        <Escena ids={['bombonera']} from={0} />
      </header>
      {promos && promos.length > 0 && (
        <div className={`etiquetas ${promos.length > 1 ? 'lg:grid-cols-2' : ''}`}>{promos.map((p) => <PromoLabel key={p.id} promo={p} products={products ?? []} />)}</div>
      )}
      {products === null ? (
        <ul className="piezas tres mt-16">{Array.from({ length: 3 }).map((_, i) => <li key={i}><TileSkeleton /></li>)}</ul>
      ) : products.length ? (
        <section className="tramo" aria-labelledby="con-descuento">
          <h2 id="con-descuento" className="t2">{t('promos.products')}</h2>
          <TileGrid products={products} />
        </section>
      ) : <EmptyState title={t('promos.emptyTitle')} description={t('promos.emptyText')} action={<Link to="/carta" className="boton">{t('cart.browse')}</Link>} />}
    </div>
  );
}
