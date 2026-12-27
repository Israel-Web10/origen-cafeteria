import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api y /uploads se reenvían al backend (sin CORS ni URLs incrustadas).
// En producción el frontend usa VITE_API_URL o, por defecto, /api en el mismo dominio.
const backend = process.env.VITE_DEV_BACKEND || 'http://localhost:4000';

const originOf = (url?: string) => {
  try { return url && /^https?:\/\//.test(url) ? new URL(url).origin : ''; } catch { return ''; }
};

/**
 * Completa la CSP de dist/_headers con los dominios reales al compilar:
 *   __API_ORIGIN__   → origen de VITE_API_URL (vacío si la API está en el mismo dominio)
 *   __MEDIA_ORIGIN__ → origen de VITE_MEDIA_URL (dominio público de las fotos en R2; vacío si no hay)
 * Antes el archivo traía "api.tu-dominio.com" fijo: publicado tal cual, la CSP bloqueaba la API real.
 */
function cspDomains(env: Record<string, string>): Plugin {
  let outDir = 'dist';
  return {
    name: 'origen-csp-domains',
    apply: 'build',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      const file = path.join(outDir, '_headers');
      if (!fs.existsSync(file)) return;
      const api = originOf(env.VITE_API_URL);
      const media = originOf(env.VITE_MEDIA_URL);
      const text = fs.readFileSync(file, 'utf8')
        .replace(/ ?__API_ORIGIN__/g, api ? ` ${api}` : '')
        .replace(/ ?__MEDIA_ORIGIN__/g, media ? ` ${media}` : '');
      fs.writeFileSync(file, text);
    },
  };
}

// Páginas públicas que Google debe conocer (las de productos y categorías las encuentra desde /carta)
const SITEMAP_PATHS = [
  '/', '/carta', '/promociones', '/historia', '/la-cafeteria', '/visitanos', '/preguntas-frecuentes',
  '/legal/privacy', '/legal/cookies', '/legal/terms', '/legal/refunds',
];
// Páginas privadas o sin valor para un buscador (carrito, pedidos con enlace secreto, cuentas, panel)
const ROBOTS_DISALLOW = ['/admin', '/api/', '/carrito', '/checkout', '/pedido/', '/seguimiento', '/login', '/registro', '/mis-pedidos', '/perfil'];

/**
 * robots.txt y sitemap.xml para Google, generados al compilar con VITE_SITE_URL (la dirección pública de la web,
 * p. ej. https://www.origen.com.bo). Sin VITE_SITE_URL solo se genera robots.txt, sin mapa del sitio: un sitemap
 * exige direcciones completas. La vista previa pública (DEMO_MODE) no usa estos archivos: el servidor le dice a
 * Google que no la indexe (backend/src/frontendHost.js).
 */
function seoFiles(env: Record<string, string>): Plugin {
  let outDir = 'dist';
  return {
    name: 'origen-seo-files',
    apply: 'build',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      const site = originOf(env.VITE_SITE_URL);
      const robots = [
        '# Generado al compilar (frontend/vite.config.ts).',
        'User-agent: *',
        'Allow: /',
        ...ROBOTS_DISALLOW.map((p) => `Disallow: ${p}`),
        ...(site ? ['', `Sitemap: ${site}/sitemap.xml`] : []),
        '',
      ].join('\n');
      fs.writeFileSync(path.join(outDir, 'robots.txt'), robots);
      if (!site) {
        console.warn('[seo] Sin VITE_SITE_URL: se generó robots.txt pero no sitemap.xml (necesita la dirección pública de la web).');
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const urls = SITEMAP_PATHS.map((p) => `  <url><loc>${site}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod></url>`);
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const allEnv = { ...env, ...process.env } as Record<string, string>;
  return {
    plugins: [react(), cspDomains(allEnv), seoFiles(allEnv)],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/uploads': { target: backend, changeOrigin: true },
      },
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      // Las tipografías siempre como archivo: incrustadas como data: las bloquea la CSP (font-src 'self')
      assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            motion: ['framer-motion'],
            i18n: ['i18next', 'react-i18next'],
          },
        },
      },
    },
  };
});
