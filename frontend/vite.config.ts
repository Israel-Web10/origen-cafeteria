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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), cspDomains({ ...env, ...process.env } as Record<string, string>)],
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
