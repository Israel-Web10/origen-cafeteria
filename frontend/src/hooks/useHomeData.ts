// Datos del inicio. Los usan todos los estilos de la web (themes/): cada uno pone su diseño, los datos son los mismos.
import { useEffect, useState } from 'react';
import type { Category, ImageAsset, Product, Promotion } from '../types';
import * as catalog from '../services/catalogService';
import { listImages } from '../services/contentService';

export function useHomeData() {
  // null = cargando · [] = la carta no tiene tabletas
  const [bars, setBars] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [popular, setPopular] = useState<Product[]>([]);
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [gallery, setGallery] = useState<ImageAsset[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      catalog.listCategories(),
      catalog.listProducts({ featured: true, limit: 12 }),
      catalog.listProducts({ sort: 'popular', limit: 8 }),
      catalog.listPromotions(),
      listImages('facility').catch(() => []),
      catalog.listProducts({ category: 'tabletas', limit: 6 }).catch(() => []),
    ])
      .then(([cats, feat, pop, pr, imgs, choc]) => {
        setBars(choc);
        setCategories(cats);
        setFeatured(feat);
        setPopular(pop.filter((p) => (p.popularity ?? 0) > 0));
        setPromos(pr);
        setGallery(imgs);
      })
      .catch(() => { setFailed(true); setFeatured([]); setBars([]); });
  }, []);

  return { bars, categories, featured, popular, promos, gallery, failed };
}
