import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { Category, ImageAsset, Product, Promotion } from '../types';
import * as catalog from '../services/catalogService';
import { listImages } from '../services/contentService';
import { ChocolateHero } from '../components/ChocolateHero';
import { WordMarquee } from '../components/WordMarquee';
import { ExpandingPanels } from '../components/ExpandingPanels';
import { ImmersiveHero } from '../components/ImmersiveHero';
import { StreetScene } from '../components/StreetScene';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Loading';
import { Carousel } from '../components/Carousel';
import { CoffeeJourney } from '../components/CoffeeJourney';
import { HowToOrder } from '../components/HowToOrder';
import { LatteSequence } from '../components/LatteSequence';
import { Lightbox } from '../components/Lightbox';
import { FloatingBeans, Magnetic, RevealText, Tilt3D, VelocityMarquee } from '../components/Motion3D';
import { useConfig, useCalmMotion } from '../context/ConfigContext';
import { assetUrl } from '../services/api';
import { formatDate, tr } from '../lib/format';
import { openStatus, parseHours } from '../lib/hours';
import { AnimeHero, AnimeStrip } from '../components/anime/AnimeHero';
import { VhsOverlay } from '../components/anime/VhsOverlay';
import '../styles/anime.css';

function Reveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const calm = useCalmMotion();
  return (
    <motion.div className={className} initial={calm ? false : { opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.7, ease: [0.22, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

export function Home() {
  const { t, i18n } = useTranslation();
  const { settings } = useConfig();
  const navigate = useNavigate();
  // Los colores tiñen también lo que vive fuera de la página (encabezado, pie, carrito, ayuda) mientras se está en el inicio
  useLayoutEffect(() => {
    document.body.classList.add('anime-tonos');
    return () => document.body.classList.remove('anime-tonos');
  }, []);
  // null = cargando · [] = la carta no tiene tabletas (se muestra la portada de la cafetería)
  const [bars, setBars] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [popular, setPopular] = useState<Product[]>([]);
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [gallery, setGallery] = useState<ImageAsset[]>([]);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<number | null>(null);
  // Primero la calle; tras "Entrar", el interior. Se recuerda en la sesión para no repetir la entrada.
  const [inside, setInside] = useState(() => {
    try { return sessionStorage.getItem('origen_inside') === '1'; } catch { return false; }
  });
  const page = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const enter = () => {
    try { sessionStorage.setItem('origen_inside', '1'); } catch { /* sin almacenamiento */ }
    setInside(true);
    scene.current?.scrollIntoView();
  };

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

  // Cada sección descansa mientras no está en pantalla: sus animaciones se pausan (styles/anime.css, [data-lejos])
  useEffect(() => {
    const root = page.current;
    if (!root) return;
    const io = new IntersectionObserver((list) => list.forEach((e) => e.target.toggleAttribute('data-lejos', !e.isIntersecting)), { rootMargin: '80px 0px' });
    const watch = () => Array.from(root.children).forEach((el) => io.observe(el));
    watch();
    const added = new MutationObserver(watch); // las secciones con datos aparecen después
    added.observe(root, { childList: true });
    return () => { io.disconnect(); added.disconnect(); };
  }, []);

  // Fotos de productos reales para la cinta (destacados + populares, sin repetir)
  const marquee = [...(featured || []), ...popular]
    .filter((p, i, a) => p.image_url && a.findIndex((q) => q.id === p.id) === i)
    .slice(0, 12)
    .map((p) => ({ src: assetUrl(p.image_url) ?? '', label: tr(p, i18n.language), to: `/producto/${p.slug}` }));

  // La ficha de la portada: un producto real con foto y a la venta, mejor si está en promoción
  const candidates = [...(featured || []), ...popular].filter((p) => p.purchasable && p.image_url);
  const offer = candidates.find((p) => p.promotion) ?? candidates[0];

  const hours = parseHours(settings.opening_hours);
  const status = openStatus(hours, settings.timezone);
  const lang = i18n.language;
  const street = settings.street_scene_enabled !== 'false';

  return (
    <div ref={page} className="anime anime-tonos">
      <VhsOverlay />
      <AnimeHero offer={offer} next="#explorar" />
      <AnimeStrip words={categories.map((c) => tr(c, lang))} />
      {bars === null ? (
        <div className="h-[100svh] bg-espresso" aria-busy="true" />
      ) : bars.length > 0 ? (
        <ChocolateHero bars={bars} />
      ) : (
        <div ref={scene}>
          {street && !inside ? (
            <StreetScene onEnter={enter} />
          ) : (
            <motion.div initial={inside ? { opacity: 0, scale: 1.08 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}>
              <ImmersiveHero as="h2" />
            </motion.div>
          )}
        </div>
      )}

      <WordMarquee rows={[t('chocolate.marquee1'), t('chocolate.marquee2'), t('chocolate.marquee3')]} />

      {/* Categorías: la puerta a cada espacio de la carta */}
      <section id="explorar" className="franja80">
        <div className="section py-16 md:py-24">
        <Reveal>
          <p className="eyebrow ep mb-3">{t('home.exploreEyebrow')}</p>
          <RevealText text={t('home.exploreTitle')} className="titular mb-9" />
        </Reveal>
        {failed && <p className="text-rose">{t('errors.network_error')}</p>}
        <ExpandingPanels items={categories.map((c) => ({
          id: c.id, to: `/carta/${c.slug}`, title: tr(c, lang), text: tr(c, lang, 'description'), image: assetUrl(c.image_url),
          note: c.product_count ? t('home.productCount', { count: c.product_count }) : undefined,
        }))} />
        </div>
      </section>

      {/* Cinta de la carta: se acelera y se inclina con la velocidad del scroll */}
      {marquee.length >= 4 && (
        <section className="franja80 franja80-turquesa py-9" aria-label={t('home.featuredTitle')}>
          <VelocityMarquee items={marquee} label={t('home.featuredTitle')} />
        </section>
      )}

      {/* El ritual: el latte art se forma al desplazar (secuencia de cuadros en un canvas) */}
      <LatteSequence />

      {/* Destacados */}
      <section className="franja80">
        <div className="section py-16 md:py-24 relative isolate">
        <FloatingBeans art="/media/anime/grano.svg" />
        <Reveal><p className="eyebrow ep mb-3">{t('home.featuredEyebrow')}</p><RevealText text={t('home.featuredTitle')} className="titular mb-9 sm:pr-28" /></Reveal>
        {featured === null ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
        ) : featured.length ? (
          <Carousel label={t('home.featuredTitle')}>{featured.map((p) => <ProductCard key={p.id} product={p} />)}</Carousel>
        ) : (
          <p className="text-charcoal/60">{t('home.noFeatured')} <Link to="/carta" className="underline text-gold-dark">{t('home.ctaMenu')}</Link></p>
        )}
        </div>
      </section>

      {/* Del cafetal a la taza: relato guiado por el scroll */}
      <CoffeeJourney />

      {/* Promociones vigentes */}
      {promos.length > 0 && (
        <section className="franja80 franja80-indigo">
          <div className="section py-16 md:py-24">
            <Reveal className="relative">
              <img src="/media/anime/cacao.svg" alt="" loading="lazy" width="420" height="400" className="absolute right-0 -top-10 w-60 lg:w-72 h-auto max-md:hidden" />
              <p className="eyebrow ep !text-gold-light mb-3">{t('home.promoEyebrow')}</p>
              <h2 className="titular titular-tinta mb-9">{t('home.promoTitle')}</h2>
              <ul className="grid md:grid-cols-2 gap-6 relative">
                {promos.slice(0, 4).map((p) => (
                  <li key={p.id} className="boleto80">
                    <span className="boleto80-valor">{p.kind === 'percent' ? `−${p.value}%` : t('product.promo')}</span>
                    <span className="block p-4">
                      <span className="block font-cartel text-xl leading-tight text-espresso">{tr(p, lang)}</span>
                      <span className="block text-sm text-charcoal/80 mt-1">
                        {p.product_name || p.category_name} · {t('home.until', { date: formatDate(p.ends_at, lang, { dateStyle: 'medium' }) })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <span className="block mt-9 relative"><Magnetic><Link to="/promociones" className="btn-gold">{t('home.promoCta')}</Link></Magnetic></span>
            </Reveal>
          </div>
        </section>
      )}

      {/* Lo más pedido (datos reales de ventas de los últimos 90 días) */}
      {popular.length > 0 && (
        <section className="franja80">
          <div className="section py-16 md:py-24 ranking80">
            <Reveal><p className="eyebrow ep mb-3">{t('home.popularEyebrow')}</p><RevealText text={t('home.popularTitle')} className="titular mb-9 sm:pr-28" /></Reveal>
            <Carousel label={t('home.popularTitle')}>{popular.map((p) => <ProductCard key={p.id} product={p} />)}</Carousel>
          </div>
        </section>
      )}

      <HowToOrder />

      {/* Historia */}
      <section className="franja80">
        <div className="section py-16 md:py-24 grid md:grid-cols-2 gap-10 md:gap-14 items-center">
        <Reveal>
          <Tilt3D max={6}>
            <div className="relative aspect-[4/3] rounded-card overflow-hidden shadow-lift">
              {settings.story_poster_url && <img src={assetUrl(settings.story_poster_url)} alt="" className="w-full h-full object-cover" loading="lazy" />}
              <div className="absolute inset-0 bg-gradient-to-tr from-espresso/60 to-transparent" />
              <p className="absolute bottom-3 left-3 text-[11px] text-cream/70 bg-espresso/50 px-2 py-0.5 rounded-full">{t('home.illustrativeShort')}</p>
            </div>
          </Tilt3D>
        </Reveal>
        <Reveal>
          <p className="eyebrow ep mb-3">{t('home.storyEyebrow')}</p>
          <RevealText text={t('home.storyTitle')} className="titular titular-medio mb-5" />
          <p className="text-charcoal/85 text-lg mb-6">{t('home.storyText')}</p>
          <Magnetic><Link to="/historia" className="btn-outline">{t('home.ctaStory')}</Link></Magnetic>
        </Reveal>
        </div>
      </section>

      {/* Galería del local (fotos subidas por el gerente) */}
      {gallery.length > 0 && (
        <section className="franja80 franja80-turquesa">
          <div className="section py-16 md:py-24">
          <RevealText text={t('home.galleryTitle')} className="titular titular-medio mb-9 sm:pr-28" />
          <Carousel label={t('home.galleryTitle')} itemClassName="w-[85%] sm:w-[48%] lg:w-[32%]">
            {gallery.map((img, i) => (
              <button key={img.id} type="button" onClick={() => setPhoto(i)} className="group relative block w-full aspect-[4/3] rounded-card overflow-hidden" aria-label={t('home.openPhoto', { name: img.alt_text || '' })}>
                <img src={assetUrl(img.url)} alt={img.alt_text || ''} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-espresso/0 group-hover:bg-espresso/20 transition-colors" aria-hidden />
                {img.is_illustrative && <span className="absolute bottom-2 left-2 text-[11px] text-cream bg-espresso/60 px-2 py-0.5 rounded-full">{t('home.illustrativeShort')}</span>}
              </button>
            ))}
          </Carousel>
          <Lightbox images={gallery.map((g) => ({ src: assetUrl(g.url) ?? '', alt: g.alt_text || '', illustrative: g.is_illustrative }))} index={photo} onClose={() => setPhoto(null)} />
          </div>
        </section>
      )}

      {/* La calle del local: con la portada de chocolate, la fachada invita a visitarnos */}
      {street && !!bars?.length && <StreetScene onEnter={() => navigate('/la-cafeteria')} />}

      {/* Visítanos */}
      <section className="franja80 franja80-rosa">
        <div className="section py-16 md:py-24">
        <Reveal className="card p-8 md:p-10 grid md:grid-cols-[1.2fr_1fr] gap-8 items-center">
          <div>
            <span className={`badge mb-3 ${status.open ? 'bg-olive/15 text-olive' : 'bg-rose/10 text-rose'}`}>
              ● {status.open ? t('hours.openNow', { time: status.closesAt }) : status.opensAt ? t('hours.closedNow', { day: t(`days.${status.opensDay}`), time: status.opensAt }) : t('hours.closed')}
            </span>
            <RevealText text={t('home.visitTitle')} className="titular titular-medio mb-3" />
            <p className="text-charcoal/85 mb-6">{settings.address || t('visit.addressPending')}{settings.city ? ` · ${settings.city}` : ''}</p>
            <div className="flex flex-wrap gap-3">
              <Magnetic><Link to="/visitanos" className="btn-primary">{t('home.ctaVisit')}</Link></Magnetic>
              <Link to="/seguimiento" className="btn-outline">{t('nav.track')}</Link>
            </div>
          </div>
          <div className="hidden md:flex justify-center"><img src="/media/anime/para-llevar.svg" alt="" loading="lazy" width="380" height="420" className="w-52 h-auto animate-float" /></div>
        </Reveal>
        </div>
      </section>
    </div>
  );
}
