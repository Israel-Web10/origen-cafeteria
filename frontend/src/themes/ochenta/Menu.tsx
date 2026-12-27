import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { Category } from '../../types';
import { MenuFilters } from '../../components/MenuFilters';
import { ProductGrid } from '../../components/ProductGrid';
import { ProductCardSkeleton } from '../../components/Loading';
import { EmptyState } from '../../components/EmptyState';
import { categoryArt, InkStrip, Shelf, Steam, Tomo, TOMO_DIR, TomoHero, type Layer } from './Tomo';
import { assetUrl } from '../../services/api';
import { useMenu } from '../../hooks/useMenu';
import { tr } from '../../lib/format';

/** Portada de la carta: la barra servida. Una categoría lleva su foto (la que elige el gerente) y su dibujo. */
function coverLayers(category?: Category): Layer[] {
  const beans: Layer = { file: 'carta-vuelo.svg', prof: -0.12, className: 'flota80' };
  if (!category) {
    return [
      { file: 'carta-fondo.svg', prof: 0.34 },
      { file: 'carta-atras.svg', prof: 0.17 },
      { file: 'carta-barra.svg', prof: 0.06, children: <Steam x={50} y={50} w={6} /> },
      beans,
    ];
  }
  return [
    { file: 'carta-fondo.svg', prof: 0.34 },
    ...(category.image_url ? [{ prof: 0.16, children: <span className="portadilla-foto"><img src={assetUrl(category.image_url)} alt="" decoding="async" /></span> }] : []),
    { prof: 0.05, children: <img src={TOMO_DIR + categoryArt(category.slug)} alt="" className={`portadilla-figura ${category.image_url ? '' : 'portadilla-figura-sola'}`} draggable={false} /> },
    beans,
  ];
}

export function Menu() {
  const { t, i18n } = useTranslation();
  const m = useMenu();
  const { categorySlug, categories, active, products, grouped, debounced, sort } = m;

  return (
    <Tomo accent="naranja">
      {/* Al entrar directo a una categoría, la portada espera a saber cuál es: así no se ve antes la general */}
      <TomoHero
        waiting={!!categorySlug && !m.ready}
        title={active ? tr(active, i18n.language) : t('menu.title')}
        subtitle={active ? tr(active, i18n.language, 'description') : t('menu.subtitle')}
        back={active && { to: '/carta', label: t('menu.title') }}
        layers={coverLayers(active)}
      />

      <MenuFilters menu={m} className="filtros80" />

      <div className="section py-8 md:py-10">
        {m.error && <p role="alert" className="text-rose mb-4">{m.error}</p>}
        {products === null ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">{Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : products.length === 0 ? (
          <EmptyState icon={<img src={TOMO_DIR + categoryArt()} alt="" className="w-32" />} title={t('menu.emptyTitle')} description={t('menu.emptyText')} action={<Link to="/carta" className="btn-outline" onClick={m.clearSearch}>{t('menu.reset')}</Link>} />
        ) : (
          <>
            <p className="text-sm text-charcoal/60 mb-6" aria-live="polite">{t('menu.results', { count: products.length })}</p>
            <AnimatePresence mode="wait">
              {grouped ? (
                <motion.div key="grouped" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {grouped.map(({ category, items }) => (
                    <section key={category.id} className="mb-16" aria-labelledby={`cat-${category.id}`}>
                      <Shelf id={`cat-${category.id}`} title={tr(category, i18n.language)} art={categoryArt(category.slug)}>
                        <Link to={`/carta/${category.slug}`} className="mostrador-enlace">{t('menu.seeCategory')}</Link>
                      </Shelf>
                      <ProductGrid products={items} />
                    </section>
                  ))}
                </motion.div>
              ) : (
                <motion.div key={`${categorySlug}-${sort}-${debounced}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <ProductGrid products={products} />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
      <InkStrip words={categories.map((c) => tr(c, i18n.language))} />
    </Tomo>
  );
}
