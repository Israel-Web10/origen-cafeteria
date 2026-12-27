// Catálogo de estilos de la web. Un estilo es el diseño completo de las páginas principales: inicio, carta, producto,
// promociones, nuestro local y acceso. Los datos son los mismos en todos (hooks/) y lo demás de la web es común.
// El gerente elige cuál se usa y en qué fechas (Panel → Estilos). Cada uno se descarga solo cuando está en uso.
//
// Para añadir un estilo:
//   1. Su carpeta aquí, con un index.ts que exporte las seis páginas.
//   2. Su entrada en THEMES (abajo) y su id en THEME_IDS de backend/src/services/themeService.js.
//   3. Sus textos (admin.styles.themes.<id>) y sus capturas (public/media/estilos/<id>-*.webp).
import type { ComponentType } from 'react';

export type ThemeId = 'elegante' | 'original' | 'ochenta';
export const DEFAULT_THEME: ThemeId = 'elegante';

export type ThemePage = 'Home' | 'Menu' | 'ProductDetail' | 'Promotions' | 'CafePage' | 'Login';
export type ThemePages = Record<ThemePage, ComponentType>;

export interface CurtainLook {
  tone: string;
  /** Solo en los años 80: color de la sombra de la letra de cartel */
  ink?: string;
}

interface Theme {
  load: () => Promise<ThemePages>;
  /** Con el que sale en el calendario del panel (letra blanca encima) */
  colour: string;
  /** Páginas con portada a toda pantalla: la barra flota transparente encima */
  overlay: string[];
  /** Color de espera mientras se descarga: en las páginas con portada y en las demás */
  splash: { cover: string; page: string };
  /** Cambios de página discretos: fundido simple y una hoja de papel con el nombre en letra fina */
  quiet?: boolean;
  /** Secciones que se quedan puestas al pasar de una de sus páginas a otra: así la mesa de la carta gira de categoría en categoría */
  steady?: string[];
  /** Lámina que cae al cambiar de sección (components/PageCurtain.tsx) */
  curtain: Record<string, CurtainLook>;
}

export const THEMES: Record<ThemeId, Theme> = {
  elegante: {
    load: () => import('./elegante'),
    colour: '#1f5c40',
    overlay: ['/'],
    splash: { cover: '#143526', page: '#f5f6f1' },
    quiet: true,
    steady: ['/carta'],
    // La portada es siempre verde (la primera tableta); las demás, del papel elegido en Marca → Paleta
    curtain: { '/': { tone: '#143526' }, ...Object.fromEntries(['/carta', '/promociones', '/la-cafeteria', '/login'].map((path) => [path, { tone: 'rgb(var(--e-tinta))' }])) },
  },
  original: {
    load: () => import('./original'),
    colour: '#9a5a2f',
    overlay: ['/', '/carta', '/promociones', '/la-cafeteria'],
    splash: { cover: '#2a1a12', page: '#f6efe4' },
    curtain: {
      '/': { tone: '#3d1f12' },
      '/carta': { tone: '#7b4526' },
      '/promociones': { tone: '#7d2b3d' },
      '/la-cafeteria': { tone: '#8f4d22' },
      '/login': { tone: '#1c0e08' },
    },
  },
  ochenta: {
    load: () => import('./ochenta'),
    colour: '#c2255c',
    // Carta, Promociones y Nuestro local empiezan en papel (Tomo.tsx): ahí la barra va opaca
    overlay: ['/'],
    splash: { cover: '#2a1a12', page: '#f6efe4' },
    curtain: {
      '/': { tone: '#3d1f12' },
      '/carta': { tone: '#140a26', ink: '#ffb347' },
      '/promociones': { tone: '#140a26', ink: '#ff5e8a' },
      '/la-cafeteria': { tone: '#140a26', ink: '#3ec1d3' },
      '/login': { tone: '#1c0e08' },
    },
  },
};
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const asTheme = (value: unknown): ThemeId | null =>
  (typeof value === 'string' && value in THEMES ? (value as ThemeId) : null);

const pages = new Map<ThemeId, ThemePages>();
const downloads = new Map<ThemeId, Promise<ThemePages | undefined>>();

/** Las páginas de un estilo, si ya se descargó. */
export const themePages = (id: ThemeId) => pages.get(id);

/** Descarga un estilo una sola vez. `undefined`: la web se está recargando para traer una versión nueva (ver main.tsx). */
export function loadTheme(id: ThemeId) {
  let download = downloads.get(id);
  if (!download) {
    download = THEMES[id].load().then((module: ThemePages | undefined) => { if (module) pages.set(id, module); return module; });
    download.catch(() => downloads.delete(id)); // sin conexión: se puede volver a intentar
    downloads.set(id, download);
  }
  return download;
}
