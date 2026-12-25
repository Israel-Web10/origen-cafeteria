import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { Category, Product } from '../types';
import * as catalog from '../services/catalogService';
import type { ProductQuery } from '../services/catalogService';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Loading';
import { EmptyState } from '../components/EmptyState';
import { categoryArt, InkStrip, Shelf, Steam, Tomo, TOMO_DIR, TomoHero, type Layer } from '../components/anime/Tomo';
import { assetUrl, errorMessage } from '../services/api';
import { tr } from '../lib/format';
import { staggerContainer, staggerItem } from '../lib/transitions';

type Sort = NonNullable<ProductQuery['sort']>;

// Las categorías ya leídas: al pasar de una a otra, la portada sale con su título y su dibujo desde el primer momento
let known: Category[] = [];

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
  const { category: categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>(known);
  const [ready, setReady] = useState(known.length > 0);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(params.get('q') || '');
  const [debounced, setDebounced] = useState(search);
  const sort = (params.get('orden') as Sort) || 'recommended';
  const onlyPromo = params.get('promo') === '1';
  const onlyNew = params.get('nuevo') === '1';

  useEffect(() => {
    catalog.listCategories().then((c) => { known = c; setCategories(c); }).catch(() => {}).finally(() => setReady(true));
  }, []);
  useEffect(() => { const id = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(id); }, [search]);

  useEffect(() => {
    let cancelled = false;
    setProducts(null);
    catalog
      .listProducts({ category: categorySlug, search: debounced || undefined, sort, promo: onlyPromo || undefined, new: onlyNew || undefined })
      .then((p) => { if (!cancelled) { setProducts(p); setError(null); } })
      .catch((e) => { if (!cancelled) { setError(errorMessage(e)); setProducts([]); } });
    return () => { cancelled = true; };
  }, [categorySlug, debounced, sort, onlyPromo, onlyNew]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const active = categories.find((c) => c.slug === categorySlug);
  const grouped = useMemo(() => {
    if (!products || categorySlug || debounced || sort !== 'recommended') return null;
    const map = new Map<number, Product[]>();
    for (const p of products) map.set(p.category_id, [...(map.get(p.category_id) || []), p]);
    return categories.filter((c) => map.has(c.id)).map((c) => ({ category: c, items: map.get(c.id)! }));
  }, [products, categories, categorySlug, debounced, sort]);

  return (
    <Tomo accent="naranja">
      {/* Al entrar directo a una categoría, la portada espera a saber cuál es: así no se ve antes la general */}
      <TomoHero
        waiting={!!categorySlug && !ready}
        title={active ? tr(active, i18n.language) : t('menu.title')}
        subtitle={active ? tr(active, i18n.language, 'description') : t('menu.subtitle')}
        back={active && { to: '/carta', label: t('menu.title') }}
        layers={coverLayers(active)}
      />

      <div className="sticky top-[var(--header-h)] z-30 filtros80">
        <div className="section py-2.5 sm:py-3 flex flex-col gap-2 sm:gap-3">
          <nav className="flex gap-2 overflow-x-auto no-scrollbar" aria-label={t('menu.categories')}>
            <Link to="/carta" className={`chip ${!categorySlug ? 'chip-on' : 'chip-off'}`}>{t('menu.all')}</Link>
            {categories.map((c) => (
              <Link key={c.id} to={`/carta/${c.slug}`} className={`chip ${categorySlug === c.slug ? 'chip-on' : 'chip-off'}`} aria-current={categorySlug === c.slug ? 'page' : undefined}>
                {tr(c, i18n.language)}
              </Link>
            ))}
          </nav>
          {/* En el celular: buscador en una fila y orden + filtros en otra fila deslizable (la barra fija ocupa menos) */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:items-center">
            <label className="sm:flex-1 sm:min-w-[200px]">
              <span className="sr-only">{t('menu.search')}</span>
              <input name="q" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setParam('q', e.target.value || null); }} placeholder={t('menu.searchPlaceholder')} className="input !py-2" />
            </label>
            <div className="flex gap-2 items-center overflow-x-auto no-scrollbar">
            <label className="shrink-0">
              <span className="sr-only">{t('menu.sort')}</span>
              <select name="orden" value={sort} onChange={(e) => setParam('orden', e.target.value === 'recommended' ? null : e.target.value)} className="input !py-2 !w-auto">
                {(['recommended', 'popular', 'price_asc', 'price_desc', 'newest', 'name'] as Sort[]).map((s) => <option key={s} value={s}>{t(`menu.sorts.${s}`)}</option>)}
              </select>
            </label>
            <button className={`chip shrink-0 ${onlyPromo ? 'chip-on' : 'chip-off'}`} aria-pressed={onlyPromo} onClick={() => setParam('promo', onlyPromo ? null : '1')}>{t('menu.onlyPromo')}</button>
            <button className={`chip shrink-0 ${onlyNew ? 'chip-on' : 'chip-off'}`} aria-pressed={onlyNew} onClick={() => setParam('nuevo', onlyNew ? null : '1')}>{t('menu.onlyNew')}</button>
            </div>
          </div>
        </div>
      </div>

      <div className="section py-8 md:py-10">
        {error && <p role="alert" className="text-rose mb-4">{error}</p>}
        {products === null ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">{Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : products.length === 0 ? (
          <EmptyState icon={<img src={TOMO_DIR + categoryArt()} alt="" className="w-32" />} title={t('menu.emptyTitle')} description={t('menu.emptyText')} action={<Link to="/carta" className="btn-outline" onClick={() => setSearch('')}>{t('menu.reset')}</Link>} />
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

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <motion.ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6" variants={staggerContainer} initial="hidden" animate="show">
      {products.map((p) => <motion.li key={p.id} variants={staggerItem}><ProductCard product={p} /></motion.li>)}
    </motion.ul>
  );
}
