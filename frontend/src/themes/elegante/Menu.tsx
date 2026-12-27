// Nuestra carta: índice fijo a un lado, productos por categorías y todo lo demás en segundo plano.
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Product } from '../../types';
import { SORTS, useMenu } from '../../hooks/useMenu';
import { EmptyState } from '../../components/EmptyState';
import { tr } from '../../lib/format';
import { photo, Tile, TileSkeleton } from './parts';
import { Escena } from './objetos/Escena';
import { objectFor } from './objetos/objetos';

export function Menu() {
  const { t, i18n } = useTranslation();
  const m = useMenu();
  const navigate = useNavigate();
  const { categorySlug, categories, active, products, grouped } = m;
  const lang = i18n.language;
  const place = Math.max(0, categories.findIndex((c) => c.slug === categorySlug));
  const waiting = !!categorySlug && !m.ready; // al entrar directo a una categoría, el título espera a saber cuál es

  return (
    <div className="caja">
      <header className="cabeza carta-cabeza">
        {active && <Link to="/carta" className="enlace mb-3">{t('menu.title')}</Link>}
        <h1 className="t1">{waiting ? '\u00a0' : active ? tr(active, lang) : t('menu.title')}</h1>
        <p className="entrada mt-4 max-w-[34em]">{waiting ? '\u00a0' : active ? tr(active, lang, 'description') : t('menu.subtitle')}</p>
        {categories.length > 0 && !waiting && (
          <Escena
            className="carta-mesa" ids={categories.map(objectFor)} photos={categories.map((c) => c.image_url ? photo(c.image_url) : undefined)} index={place}
            onTurn={(i, done) => { if (done && i !== place) navigate(`/carta/${categories[i].slug}`); }}
          />
        )}
      </header>

      <div className="carta-e">
        <nav className="carta-indice no-scrollbar" aria-label={t('menu.categories')}>
          <Link to="/carta" aria-current={!categorySlug ? 'page' : undefined}>{t('menu.all')}</Link>
          {categories.map((c) => <Link key={c.id} to={`/carta/${c.slug}`} aria-current={categorySlug === c.slug ? 'page' : undefined}>{tr(c, lang)}</Link>)}
        </nav>

        <div className="min-w-0">
          <div className="carta-filtros">
            <label className="buscar">
              <span className="sr-only">{t('menu.search')}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
              <input name="q" type="search" value={m.search} onChange={(e) => m.setSearch(e.target.value)} placeholder={t('menu.searchPlaceholder')} />
            </label>
            <div className="carta-opciones no-scrollbar">
              <label>
                <span className="sr-only">{t('menu.sort')}</span>
                <select name="orden" value={m.sort} onChange={(e) => m.setSort(e.target.value)}>
                  {SORTS.map((s) => <option key={s} value={s}>{t(`menu.sorts.${s}`)}</option>)}
                </select>
              </label>
              <button aria-pressed={m.onlyPromo} onClick={m.togglePromo}>{t('menu.onlyPromo')}</button>
              <button aria-pressed={m.onlyNew} onClick={m.toggleNew}>{t('menu.onlyNew')}</button>
            </div>
          </div>

          {m.error && <p role="alert" className="text-rose mb-6">{m.error}</p>}
          {products === null ? (
            <ul className="piezas">{Array.from({ length: 6 }).map((_, i) => <li key={i}><TileSkeleton /></li>)}</ul>
          ) : products.length === 0 ? (
            <EmptyState title={t('menu.emptyTitle')} description={t('menu.emptyText')} action={<Link to="/carta" className="boton" onClick={m.clearSearch}>{t('menu.reset')}</Link>} />
          ) : (
            <>
              <p className={grouped ? 'sr-only' : 'mb-7 text-charcoal/85'} aria-live="polite">{t('menu.results', { count: products.length })}</p>
              {grouped ? grouped.map(({ category, items }) => (
                <section key={category.id} className="carta-grupo" aria-labelledby={`cat-${category.id}`}>
                  <h2 id={`cat-${category.id}`} className="t2"><Link to={`/carta/${category.slug}`}>{tr(category, lang)}</Link></h2>
                  <TileGrid products={items} />
                </section>
              )) : <TileGrid products={products} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function TileGrid({ products }: { products: Product[] }) {
  return <ul className="piezas">{products.map((p) => <li key={p.id}><Tile product={p} description /></li>)}</ul>;
}
