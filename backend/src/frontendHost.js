// Sirve la web compilada (frontend/dist) desde la misma API: UNA sola dirección para la web y la API.
// Se activa con SERVE_FRONTEND=ruta/al/dist. Pensado para la vista previa pública en Render (plan gratuito, un
// solo servicio); en producción la web va en Cloudflare Pages y Nginx/Pages ponen estas mismas cabeceras.
//
// - /assets/* (nombres con hash): caché de un año. Si un archivo de /assets no existe → 404, nunca la página
//   principal (devolver HTML con 200 para un .js rompía la app instalada tras un despliegue).
// - sw.js, manifest e index.html: sin caché, para que cada despliegue llegue enseguida.
// - Cualquier otra ruta (que no sea /api ni /uploads) → index.html: la web es una SPA.
// - La CSP de las páginas es la de frontend/dist/_headers (la misma que usa Cloudflare Pages), no la de la API.
// - index.html sale con el estilo de la web en uso escrito en <html data-theme>: así no se ve un momento otro diseño.
const fs = require('fs');
const path = require('path');
const express = require('express');

const FALLBACK_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; " +
  "img-src 'self' data: blob:; media-src 'self'; connect-src 'self' https://tiles.openfreemap.org; " +
  "worker-src 'self' blob:; frame-src 'none'; object-src 'none'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

/** Lee la CSP del bloque "/*" de _headers (ya completada por el build). */
function cspFromHeaders(dist) {
  try {
    const text = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
    const line = text.split(/\r?\n/).find((l) => /^\s+Content-Security-Policy:/.test(l));
    const csp = line?.split(':').slice(1).join(':').trim();
    return csp && !csp.includes('__') ? csp : FALLBACK_CSP;
  } catch {
    return FALLBACK_CSP;
  }
}

// Vista previa pública (DEMO_MODE): datos de ejemplo que Google no debe mostrar como si fueran la cafetería real
const NO_INDEX_ROBOTS = 'User-agent: *\nDisallow: /\n';

/** `theme`: función que dice el estilo de la web en uso (o null si no se sabe; entonces lo averigua la propia web). */
function mountFrontend(app, distDir, { demo = false, theme = async () => null } = {}) {
  const dist = path.resolve(distDir);
  const index = path.join(dist, 'index.html');
  if (!fs.existsSync(index)) {
    console.error(`[web] SERVE_FRONTEND=${distDir} no tiene index.html. Compila el frontend (npm run build --prefix frontend).`);
    process.exit(1);
  }
  if (demo) {
    app.use((req, res, next) => { res.setHeader('X-Robots-Tag', 'noindex, nofollow'); next(); });
    app.get('/robots.txt', (req, res) => res.type('text/plain').set('Cache-Control', 'no-cache').send(NO_INDEX_ROBOTS));
    app.get('/sitemap.xml', (req, res) => res.status(404).type('text/plain').send('Not found'));
  }
  const csp = cspFromHeaders(dist);
  const pageHeaders = (res) => {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  };

  app.use(express.static(dist, {
    index: false,
    setHeaders(res, file) {
      const rel = path.relative(dist, file).split(path.sep).join('/');
      if (rel.startsWith('assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      else if (rel === 'sw.js' || rel === 'manifest.webmanifest' || rel.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      else res.setHeader('Cache-Control', 'public, max-age=86400');
      if (rel === 'manifest.webmanifest') res.setHeader('Content-Type', 'application/manifest+json');
      pageHeaders(res);
    },
  }));

  // Un archivo de /assets que no existe es un 404 (no la SPA)
  app.use('/assets', (req, res) => res.status(404).type('text/plain').send('Not found'));

  app.get(/^\/(?!api(?:\/|$)|uploads\/).*/, async (req, res, next) => {
    try {
      const [html, inUse] = await Promise.all([fs.promises.readFile(index, 'utf8'), theme().catch(() => null)]);
      pageHeaders(res);
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(inUse ? html.replace(/<html\b/i, `<html data-theme="${inUse}"`) : html);
    } catch (err) { next(err); }
  });
}

module.exports = { mountFrontend, cspFromHeaders };
