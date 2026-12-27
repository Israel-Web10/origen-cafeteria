// Ficha de un producto y otros de su categoría. La usan todos los estilos de la web (themes/).
import { useEffect, useState } from 'react';
import type { Product } from '../types';
import * as catalog from '../services/catalogService';

export function useProduct(slug?: string) {
  // undefined = cargando · null = no existe
  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [related, setRelated] = useState<Product[]>([]);
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setProduct(undefined);
    catalog.getProduct(slug)
      .then((p) => {
        setProduct(p);
        setImage(p.image_url ?? null);
        catalog.listProducts({ category: p.category_slug, limit: 5 }).then((r) => setRelated(r.filter((x) => x.id !== p.id).slice(0, 4))).catch(() => {});
      })
      .catch(() => setProduct(null));
  }, [slug]);

  const gallery = product
    ? [product.image_url, ...(product.images || []).map((i) => i.url)].filter((u, i, a): u is string => !!u && a.indexOf(u) === i)
    : [];
  return { product, related, image, setImage, gallery };
}
