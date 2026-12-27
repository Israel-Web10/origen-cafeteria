import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { ProductGrid } from '../../components/ProductGrid';
import { MenuFilters } from '../../components/MenuFilters';
import { ProductCardSkeleton } from '../../components/Loading';
import { EmptyState } from '../../components/EmptyState';
import { SceneBand } from '../../components/ImmersiveHero';
import { useMenu } from '../../hooks/useMenu';
import { assetUrl } from '../../services/api';
import { tr } from '../../lib/format';

export function Menu() {
  const { t, i18n } = useTranslation();
  const m = useMenu();
  const { categorySlug, active, products, grouped } = m;
  // Al entrar directo a una categoría, el encabezado espera a saber cuál es: así no se ve antes el general
  const waiting = !!categorySlug && !m.ready;

  return (
    <div className="original">
      <SceneBand
        eyebrow={t('menu.eyebrow')}
        title={waiting ? '' : active ? tr(active, i18n.language) : t('menu.title')}
        subtitle={waiting ? '' : active ? tr(active, i18n.language, 'description') : t('menu.subtitle')}
        image={waiting ? undefined : assetUrl(active?.image_url || '/media/video/carta-poster.webp')}
        video={active || waiting ? undefined : '/media/video/carta.mp4'}
      />
      <MenuFilters menu={m} className="bg-cream sm:bg-cream/95 sm:backdrop-blur-md border-b border-espresso/10" />

      <div className="section py-10">
        {m.error && <p role="alert" className="text-rose mb-4">{m.error}</p>}
        {products === null ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">{Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : products.length === 0 ? (
          <EmptyState title={t('menu.emptyTitle')} description={t('menu.emptyText')} action={<Link to="/carta" className="btn-outline" onClick={m.clearSearch}>{t('menu.reset')}</Link>} />
        ) : (
          <>
            <p className="text-sm text-charcoal/70 mb-6" aria-live="polite">{t('menu.results', { count: products.length })}</p>
            <AnimatePresence mode="wait">
              {grouped ? (
                <motion.div key="grouped" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {grouped.map(({ category, items }) => (
                    <section key={category.id} className="mb-14" aria-labelledby={`cat-${category.id}`}>
                      <div className="flex items-end justify-between mb-5">
                        <h2 id={`cat-${category.id}`} className="text-2xl md:text-3xl">{tr(category, i18n.language)}</h2>
                        <Link to={`/carta/${category.slug}`} className="text-sm text-gold-dark hover:underline">{t('menu.seeCategory')} →</Link>
                      </div>
                      <ProductGrid products={items} />
                    </section>
                  ))}
                </motion.div>
              ) : (
                <motion.div key={`${categorySlug}-${m.sort}-${m.debounced}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <ProductGrid products={products} />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  );
}
