// Ficha de producto.
import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AddToCartForm } from '../../components/ProductCard';
import { PageLoading } from '../../components/Loading';
import { LogoMark } from '../../components/Brand';
import { useProduct } from '../../hooks/useProduct';
import { tr } from '../../lib/format';
import { photo, promoText, Tile } from './parts';

/** En el celular, el botón de ayuda se aparta mientras está encima del de comprar (elegante.css, data-comprar). */
function useClearBuyButton(productId?: number) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const buy = box.current?.querySelector('.btn-gold');
    if (!buy) return;
    // Solo cuenta la franja de abajo de la pantalla, donde está el botón de ayuda
    const band = new IntersectionObserver((seen) => document.body.toggleAttribute('data-comprar', seen[seen.length - 1].isIntersecting), { rootMargin: '-86% 0px 0px 0px' });
    band.observe(buy);
    return () => { band.disconnect(); document.body.removeAttribute('data-comprar'); };
  }, [productId]);
  return box;
}

export function ProductDetail() {
  const { t, i18n } = useTranslation();
  const { slug } = useParams();
  const { product, related, image, setImage, gallery } = useProduct(slug);
  const data = useClearBuyButton(product?.id);
  const lang = i18n.language;

  if (product === undefined) return <PageLoading />;
  if (product === null) {
    return <div className="caja tramo"><h1 className="t2 mb-8">{t('product.notFound')}</h1><Link to="/carta" className="boton">{t('cart.browse')}</Link></div>;
  }

  const name = tr(product, lang);
  const facts = [
    product.promotion && [t('product.promo'), promoText(product.promotion, lang)],
    (product.prep_time_minutes ?? 0) > 1 && [t('product.prep'), t('product.prepTime', { min: product.prep_time_minutes })],
    product.stock !== null && [t('product.availability'), product.stock > 0 ? t('product.inStock', { count: product.stock }) : t('product.soldOut')],
    (product.ingredients || product.translations?.[lang as 'en' | 'fr']?.ingredients) && [t('product.ingredients'), tr(product, lang, 'ingredients')],
    product.allergens && [t('product.allergens'), tr(product, lang, 'allergens')],
  ].filter(Boolean) as [string, string][];

  return (
    <div className="caja">
      <div className="ficha">
        <div>
          <div data-product-visual className="ficha-foto">
            {image ? <img src={photo(image)} alt={name} /> : <LogoMark className="w-24 h-24 opacity-40" />}
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex gap-3">
              {gallery.map((u) => (
                <button key={u} onClick={() => setImage(u)} aria-pressed={image === u} className="ficha-mini" aria-label={t('product.viewImage')}><img src={photo(u)} alt="" /></button>
              ))}
            </div>
          )}
        </div>
        <div ref={data} className="ficha-datos">
          {product.category_slug && <Link to={`/carta/${product.category_slug}`} className="enlace mb-3">{tr({ name: product.category_name || '', translations: product.category_translations }, lang)}</Link>}
          <h1 className="t2">{name}</h1>
          {product.description && <p className="entrada mt-5">{tr(product, lang, 'description')}</p>}
          <AddToCartForm product={product} />
          {facts.length > 0 && <dl className="datos">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      </div>
      {related.length > 0 && (
        <section className="tramo" aria-labelledby="relacionados">
          <h2 id="relacionados" className="t2">{t('product.related')}</h2>
          <ul className="piezas cuatro">{related.slice(0, 4).map((p) => <li key={p.id}><Tile product={p} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
