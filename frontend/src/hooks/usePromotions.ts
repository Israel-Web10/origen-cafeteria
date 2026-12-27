// Promociones vigentes y sus productos. Las usan todos los estilos de la web (themes/).
import { useEffect, useState } from 'react';
import type { Product, Promotion } from '../types';
import * as catalog from '../services/catalogService';
import { tr } from '../lib/format';

const DAY = 86_400_000;

export function usePromotions() {
  const [promos, setPromos] = useState<Promotion[] | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  useEffect(() => {
    catalog.listPromotions().then(setPromos).catch(() => setPromos([]));
    catalog.listProducts({ promo: true }).then(setProducts).catch(() => setProducts([]));
  }, []);
  return { promos, products };
}

/** En qué se aplica una promoción, a dónde lleva y cuántos días le quedan. */
export function describePromotion(promo: Promotion, products: Product[], lang: string) {
  // La promoción solo trae números: el nombre traducido y la dirección salen de los productos que ya tiene
  const product = products.find((p) => p.id === promo.product_id);
  const inCategory = products.find((p) => p.category_id === promo.category_id);
  const target = product ? tr(product, lang)
    : inCategory?.category_name ? tr({ name: inCategory.category_name, translations: inCategory.category_translations }, lang)
      : promo.product_name || promo.category_name || null; // null = toda la carta
  const to = product ? `/producto/${product.slug}` : inCategory?.category_slug ? `/carta/${inCategory.category_slug}` : '/carta?promo=1';
  const days = Math.ceil((new Date(promo.ends_at).getTime() - Date.now()) / DAY);
  return { target, to, days };
}
