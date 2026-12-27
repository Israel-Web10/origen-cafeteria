// Nuestro local (/la-cafeteria): el texto y las fotos que administra el gerente (Contenido → La cafetería e
// Imágenes → Instalaciones). Los usan todos los estilos de la web (themes/).
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ImageAsset, Locale, Page } from '../types';
import { getPage, listImages } from '../services/contentService';

export function useLocalPage() {
  const { i18n } = useTranslation();
  // undefined = cargando · null = no existe
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const [images, setImages] = useState<ImageAsset[]>([]);

  useEffect(() => {
    let current = true; // al cambiar de idioma, la respuesta anterior se ignora
    setPage(undefined);
    getPage('facilities', i18n.language as Locale).then((p) => current && setPage(p)).catch(() => current && setPage(null));
    return () => { current = false; };
  }, [i18n.language]);
  useEffect(() => { listImages('facility').then(setImages).catch(() => {}); }, []);

  return { page, images };
}
