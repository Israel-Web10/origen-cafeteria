// Service worker de ORIGEN: lo mínimo para instalar la web como app.
// - Solo guarda el "shell" estático: index.html, /assets (con hash) e imágenes de /media.
// - NUNCA intercepta /api ni /uploads: pedidos, pagos y stock siempre llegan del servidor.
// - Navegación network-first: con conexión siempre se recibe la última versión;
//   sin conexión se muestra el último index.html guardado.
// Se sirve con Cache-Control: no-cache para que cada despliegue lo actualice.
const VERSION = 'v3';
const CACHE = `origen-shell-${VERSION}`;
// "/" y no "/index.html": algunos hostings redirigen /index.html → / y el navegador rechaza una respuesta
// redirigida al usarla para una navegación (la página sin conexión fallaba hasta la segunda visita).
const SHELL = '/';
const MAX_ENTRIES = 120;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('origen-') && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const isNeverCached = (path) => path.startsWith('/api/') || path === '/api' || path.startsWith('/uploads/');
const isMediaImage = (path) => path.startsWith('/media/') && /\.(webp|avif|jpe?g|png|svg)$/i.test(path);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Otros orígenes (fuentes, mapas) y la API: el navegador los gestiona sin el SW.
  if (url.origin !== self.location.origin || isNeverCached(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
  } else if (isMediaImage(url.pathname) && !request.headers.has('range')) {
    event.respondWith(staleWhileRevalidate(request));
  }
  // El resto (videos, manifest, íconos, sw.js) va directo a la red.
});

// Avisos al personal (pedido nuevo, pago por revisar, chat o mensaje del buzón). El servidor envía {title, body, url, tag}.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* aviso sin contenido */ }
  event.waitUntil(self.registration.showNotification(data.title || 'ORIGEN', {
    body: data.body || '', tag: data.tag, renotify: !!data.tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: data.url || '/admin' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Solo rutas de esta web
  const target = new URL(event.notification.data?.url || '/admin', self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).pathname.startsWith('/admin')) || tabs[0];
    if (!tab) return self.clients.openWindow(target.href);
    await tab.focus();
    return tab.navigate(target.href).catch(() => self.clients.openWindow(target.href));
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    // La SPA responde index.html en cualquier ruta: se guarda como único documento.
    if (response.ok && response.type === 'basic' && (response.headers.get('content-type') || '').includes('text/html')) {
      cache.put(SHELL, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return (await cache.match(SHELL)) || offlineResponse();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic' && isAsset(response)) await save(cache, request, response.clone());
  return response;
}

// Tras un despliegue, un archivo viejo de /assets ya no existe y el hosting responde la página principal (HTML)
// con 200. Guardarlo como si fuera JavaScript rompía el panel en esa pestaña: solo se guardan tipos esperados.
function isAsset(response) {
  const type = response.headers.get('content-type') || '';
  return /javascript|css|font|image\/|application\/json|wasm/.test(type) && !type.includes('text/html');
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok && response.type === 'basic' && isAsset(response)) await save(cache, request, response.clone());
      return response;
    })
    .catch(() => cached || Response.error());
  return cached || network;
}

// Límite de entradas: los /assets de despliegues anteriores se van descartando.
async function save(cache, request, response) {
  await cache.put(request, response);
  const keys = await cache.keys();
  const excess = keys.filter((k) => new URL(k.url).pathname !== SHELL).slice(0, Math.max(0, keys.length - MAX_ENTRIES));
  await Promise.all(excess.map((k) => cache.delete(k)));
}

function offlineResponse() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ORIGEN</title>' +
      '<body style="font-family:system-ui,sans-serif;background:#F6EFE4;color:#2A1A12;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:1rem">' +
      '<div><h1>Sin conexión</h1><p>Revisa tu conexión a internet y vuelve a intentarlo.</p></div></body>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
