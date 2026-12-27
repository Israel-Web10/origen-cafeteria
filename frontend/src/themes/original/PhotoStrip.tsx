// Fotos del local en carrusel; al tocar una se abre en grande. Las sube el gerente (Imágenes → Instalaciones).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ImageAsset } from '../../types';
import { Carousel } from '../../components/Carousel';
import { Lightbox } from '../../components/Lightbox';
import { assetUrl } from '../../services/api';

export function PhotoStrip({ images }: { images: ImageAsset[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <Carousel label={t('home.galleryTitle')} itemClassName="w-[85%] sm:w-[48%] lg:w-[32%]">
        {images.map((img, i) => (
          <button key={img.id} type="button" onClick={() => setOpen(i)} className="group relative block w-full aspect-[4/3] rounded-card overflow-hidden" aria-label={t('home.openPhoto', { name: img.alt_text || '' })}>
            <img src={assetUrl(img.url)} alt={img.alt_text || ''} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-espresso/0 group-hover:bg-espresso/20 transition-colors" aria-hidden />
            {img.is_illustrative && <span className="absolute bottom-2 left-2 text-[11px] text-cream bg-espresso/75 px-2 py-0.5 rounded-full">{t('home.illustrativeShort')}</span>}
          </button>
        ))}
      </Carousel>
      <Lightbox images={images.map((g) => ({ src: assetUrl(g.url) ?? '', alt: g.alt_text || '', illustrative: g.is_illustrative }))} index={open} onClose={() => setOpen(null)} />
    </>
  );
}
