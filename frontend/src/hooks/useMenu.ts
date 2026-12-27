// La carta: categorías, búsqueda, orden y filtros (guardados en la dirección, para poder compartirla).
// La usan todos los estilos de la web (themes/).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { Category, Product } from '../types';
import * as catalog from '../services/catalogService';
import type { ProductQuery } from '../services/catalogService';
import { errorMessage } from '../services/api';

export type Sort = NonNullable<ProductQuery['sort']>;
export const SORTS: Sort[] = ['recommended', 'popular', 'price_asc', 'price_desc', 'newest', 'name'];

// Las categorías ya leídas: al pasar de una a otra, la página sale con su título desde el primer momento
let known: Category[] = [];

export function useMenu() {
  const { category: categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>(known);
  /** false hasta saber qué categorías hay: así no se ve un momento el título de la carta general */
  const [ready, setReady] = useState(known.length > 0);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearchText] = useState(params.get('q') || '');
  const [debounced, setDebounced] = useState(search);
  const sort = (params.get('orden') as Sort) || 'recommended';
  const onlyPromo = params.get('promo') === '1';
  const onlyNew = params.get('nuevo') === '1';

  useEffect(() => {
    catalog.listCategories().then((c) => { known = c; setCategories(c); }).catch(() => {}).finally(() => setReady(true));
  }, []);
  useEffect(() => { const id = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(id); }, [search]);
  // Al pasar de una categoría a otra sin salir de la página, se busca lo que diga la dirección
  const asked = useRef(params.get('q') || '');
  asked.current = params.get('q') || '';
  useEffect(() => { setSearchText(asked.current); setDebounced(asked.current); }, [categorySlug]);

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
  /** Por categorías, solo en la carta completa y sin buscar ni reordenar */
  const grouped = useMemo(() => {
    if (!products || categorySlug || debounced || sort !== 'recommended') return null;
    const map = new Map<number, Product[]>();
    for (const p of products) map.set(p.category_id, [...(map.get(p.category_id) || []), p]);
    return categories.filter((c) => map.has(c.id)).map((c) => ({ category: c, items: map.get(c.id)! }));
  }, [products, categories, categorySlug, debounced, sort]);

  return {
    categorySlug, categories, active, ready, products, grouped, error,
    search, debounced, sort, onlyPromo, onlyNew,
    setSearch: (text: string) => { setSearchText(text); setParam('q', text || null); },
    /** Vacía el buscador sin tocar la dirección (el enlace "Ver toda la carta" ya la cambia) */
    clearSearch: () => setSearchText(''),
    setSort: (value: string) => setParam('orden', value === 'recommended' ? null : value),
    togglePromo: () => setParam('promo', onlyPromo ? null : '1'),
    toggleNew: () => setParam('nuevo', onlyNew ? null : '1'),
  };
}
