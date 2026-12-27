// Revisión de la web en tamaño CELULAR con Chrome sin ventana (protocolo DevTools, sin dependencias).
//
//   node scripts/mobile-check.mjs http://localhost:4100 salida audit      todas las páginas: desbordes, imágenes rotas,
//                                                                         errores de JavaScript y botones chicos + capturas
//   node scripts/mobile-check.mjs http://localhost:4100 salida present    cada diapositiva de Panel → Presentación
//   node scripts/mobile-check.mjs http://localhost:4100 salida scroll     una página (PAGE=/historia) vista a vista al desplazar
//   node scripts/mobile-check.mjs http://localhost:4100 salida shots      capturas limpias para la presentación
//                                                                         (frontend/public/presentacion/, ver docs/PRUEBAS.md)
//   Argumentos opcionales al final: ancho y alto (por defecto 390 844). Navegador: variable CHROME.
//
// Crea un pedido de prueba y entra con la demostración del gerente: por eso SOLO acepta localhost y una instalación
// de demostración (npm run preview con DEMO_MODE=true). Nunca se usa contra la base del negocio.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [, , BASE = 'http://localhost:4100', OUT = 'out', MODE = 'audit', WIDTH = '390', HEIGHT = '844'] = process.argv;
const W = Number(WIDTH), H = Number(HEIGHT);
const CANDIDATES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const CHROME = CANDIDATES.find((c) => fs.existsSync(c));
if (!CHROME) { console.error('No encontré Chrome ni Edge. Indica la ruta con la variable CHROME.'); process.exit(1); }
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo se ejecuta contra localhost (crea pedidos de prueba).'); process.exit(1); }
const demoCheck = await fetch(`${BASE}/api/v1/settings`).then((r) => r.json()).catch(() => null);
if (!demoCheck?.demo) { console.error('La instalación no es de demostración (DEMO_MODE=true). Usa npm run preview con una base de prueba.'); process.exit(1); }
// Para correr varias revisiones a la vez: CDP_PORT distinto en cada una. IDIOMA=en|fr cambia el idioma de la web.
const PORT = Number(process.env.CDP_PORT || 9333);
const LOCALE = process.env.IDIOMA || 'es';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(os.tmpdir(), `origen-mobile-check-${PORT}`)}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', `--lang=${LOCALE}-CA`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { await sleep(200); }
}
if (!target) { console.error('Chrome no respondió'); chrome.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const listeners = new Set();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); if (m.error) rej(new Error(m.error.message)); else res(m.result); }
  else for (const l of listeners) l(m);
});
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

let errors = [];
listeners.add((m) => {
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    const frames = (d.stackTrace?.callFrames || []).slice(0, 6).map((f) => `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}`).join(' < ');
    errors.push((d.exception?.description?.split('\n')[0] || d.text) + (process.env.FULLERR ? ` @ ${frames}` : ''));
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`.slice(0, 200));
});

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
const dpr = MODE === 'shots' ? 3 : 1;
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', acceptLanguage: `${LOCALE}-CA,${LOCALE}` });

async function go(url, wait = 2500) {
  const loaded = new Promise((r) => { const l = (m) => { if (m.method === 'Page.loadEventFired') { listeners.delete(l); r(); } }; listeners.add(l); });
  await send('Page.navigate', { url: BASE + url });
  await Promise.race([loaded, sleep(15000)]);
  await sleep(wait);
}

const AUDIT = `(() => {
  const W = document.documentElement.clientWidth;
  const scrollable = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; };
  const over = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed' || cs.visibility === 'hidden' || el.closest('.sr-only')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if ((r.right > W + 1 || r.left < -1) && !scrollable(el)) {
      const parentOver = el.parentElement && over.some((o) => o.el === el.parentElement);
      over.push({ el, tag: el.tagName.toLowerCase(), cls: String(el.className?.baseVal ?? el.className ?? '').slice(0, 70), left: Math.round(r.left), right: Math.round(r.right), parentOver });
    }
  }
  const small = [...document.querySelectorAll('a[href],button,[role=button],input:not([type=hidden]),select')].filter((el) => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('.sr-only') && (r.height < 28 || r.width < 28);
  }).map((el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().slice(0, 30) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
  const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.getAttribute('src'));
  const tinyText = [...document.querySelectorAll('p,span,a,li,button,label,dd,dt,td,th')].filter((el) => el.childElementCount === 0 && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 11 && !el.closest('.sr-only') && el.getBoundingClientRect().width > 0).length;
  return { W, scrollW: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
    over: over.filter((o) => !o.parentOver).slice(0, 6).map(({ el, parentOver, ...o }) => o), small: small.slice(0, 8), smallCount: small.length, broken, tinyText,
    h1: document.querySelector('h1')?.textContent?.trim().slice(0, 50) || null };
})()`;

async function shot(name, { full = false } = {}) {
  let params = { format: 'png' };
  if (full) {
    const h = Math.min(await evaluate('document.documentElement.scrollHeight'), 5200);
    params = { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: h, scale: 0.5 } };
  }
  const { data } = await send('Page.captureScreenshot', params);
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
}

// ---------- Preparación: sin banners, carrito con productos y un pedido real ----------
await go('/', 1500);
const prep = await evaluate(`(async () => {
  const s = (await (await fetch('/api/v1/settings')).json()).settings;
  localStorage.setItem('origen_cookie_consent', JSON.stringify({ id: 'cdp', analytics: false, marketing: false, version: s.policy_version || '1', at: new Date().toISOString() }));
  sessionStorage.setItem('origen_preview_banner_closed', '1');
  localStorage.setItem('origen_locale', '${LOCALE}');
  const products = (await (await fetch('/api/v1/products?limit=40')).json());
  const list = products.products || products.items || products;
  const pick = list.filter((p) => !p.variants?.length && (p.stock === null || p.stock > 5)).slice(0, 3);
  const cart = pick.map((p, i) => ({ key: p.id + ':0', product_id: p.id, variant_id: null, quantity: i === 0 ? 2 : 1, name: p.name, image_url: p.image_url, unit_price_cents: p.price_cents, slug: p.slug, translations: p.translations }));
  localStorage.setItem('origen_cart_v2', JSON.stringify(cart));
  const methods = (await (await fetch('/api/v1/payments/methods')).json()).paymentMethods;
  const cash = methods.find((m) => m.type === 'cash');
  const r = await fetch('/api/v1/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'cdp-' + Date.now() },
    body: JSON.stringify({ customerName: 'Ana Prueba', customerPhone: '+1 416 555 0100', deliveryType: 'pickup', paymentMethodId: cash.id,
      items: cart.map((c) => ({ product_id: c.product_id, quantity: c.quantity })), acceptTerms: true }) });
  const o = await r.json();
  return { slug: pick[0]?.slug, order: o.order ? { number: o.order.order_number, token: o.order.public_token, id: o.order.id } : o };
})()`);
console.log('preparación:', JSON.stringify(prep));

const PUBLIC = [
  ['home', '/'], ['carta', '/carta'], ['producto', `/producto/${prep.slug}`], ['promociones', '/promociones'], ['historia', '/historia'],
  ['local', '/la-cafeteria'], ['visitanos', '/visitanos'], ['faq', '/preguntas-frecuentes'], ['privacidad', '/legal/privacy'],
  ['carrito', '/carrito'], ['checkout', '/checkout'], ['pedido', `/pedido/${prep.order?.number}?t=${encodeURIComponent(prep.order?.token || '')}`],
  ['seguimiento', '/seguimiento'], ['login', '/login'], ['registro', '/registro'], ['no-existe', '/pagina-que-no-existe'],
];
const ADMIN = [
  ['admin-panel', '/admin'], ['admin-pedidos', '/admin/pedidos'], ['admin-mensajes', '/admin/mensajes'], ['admin-buzon', '/admin/buzon'], ['admin-impuestos', '/admin/impuestos'], ['admin-pedido', `/admin/pedidos/${prep.order?.id}`], ['admin-pagos', '/admin/pagos'],
  ['admin-productos', '/admin/productos'], ['admin-categorias', '/admin/categorias'], ['admin-promos', '/admin/promociones'], ['admin-inventario', '/admin/inventario'],
  ['admin-reportes', '/admin/reportes'], ['admin-clientes', '/admin/clientes'], ['admin-imagenes', '/admin/imagenes'], ['admin-contenido', '/admin/contenido'],
  ['admin-monedas', '/admin/monedas'], ['admin-config', '/admin/configuracion'], ['admin-estilos', '/admin/estilos'], ['admin-presentacion', '/admin/presentacion'], ['admin-arquitectura', '/admin/arquitectura'],
];
const demoLogin = `(async () => { const r = await fetch('/api/v1/auth/demo', { method: 'POST' }); const j = await r.json(); localStorage.setItem('origen_token', j.token); return r.status; })()`;

if (MODE === 'audit') {
  const report = [];
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  for (const [name, url] of PUBLIC.filter(([n]) => !only || only.has(n))) {
    errors = [];
    await go(url);
    const a = await evaluate(AUDIT);
    await shot(name, { full: true });
    report.push({ name, url, ...a, errors: [...new Set(errors)].slice(0, 5) });
  }
  console.log('login demo:', await evaluate(demoLogin));
  for (const [name, url] of ADMIN.filter(([n]) => !only || only.has(n))) {
    errors = [];
    await go(url, 3500);
    const a = await evaluate(AUDIT);
    await shot(name, { full: true });
    report.push({ name, url, ...a, errors: [...new Set(errors)].slice(0, 5) });
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  for (const r of report) {
    const flags = [];
    if (r.scrollW > r.W) flags.push(`DESBORDA ${r.scrollW}>${r.W}`);
    if (r.over.length) flags.push(`fuera: ${r.over.map((o) => `${o.tag}.${o.cls.split(' ').slice(0, 3).join('.')}[${o.left},${o.right}]`).join(' | ')}`);
    if (r.broken.length) flags.push(`img rotas: ${r.broken.join(', ')}`);
    if (r.errors.length) flags.push(`errores: ${r.errors.join(' || ')}`);
    if (process.env.FULLERR && r.errors.length) console.log(r.errors.join(' ==== '));
    if (r.smallCount) flags.push(`toques chicos (${r.smallCount}): ${r.small.join('; ')}`);
    if (r.tinyText) flags.push(`texto <11px: ${r.tinyText}`);
    console.log(`${r.name.padEnd(20)} h=${String(r.height).padStart(5)} ${flags.join('  ·  ') || 'OK'}`);
  }
} else if (MODE === 'scroll') {
  // Recorre una página desplazando de a 80 % de pantalla y guarda cada vista (animaciones al desplazar)
  const page = process.env.PAGE || '/historia';
  errors = [];
  await go(page, 3500);
  const total = await evaluate('document.documentElement.scrollHeight');
  // SEL=selector: en vez de toda la página, 5 vistas a lo largo de esa sección (0 %, 30 %, 55 %, 80 %, 100 %)
  const sel = process.env.SEL ? await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(process.env.SEL || '')})?.getBoundingClientRect(); return r ? { top: r.top + scrollY, h: r.height } : null; })()`) : null;
  if (sel) console.log("sección", JSON.stringify(sel), await evaluate(`document.querySelector(${JSON.stringify(process.env.SEL || "")}).className + " lite=" + document.documentElement.dataset.lite + " rm=" + matchMedia("(prefers-reduced-motion: reduce)").matches + " net=" + (navigator.connection && navigator.connection.effectiveType)`));
  const ys = sel ? [0, 0.3, 0.55, 0.8, 1].map((f) => Math.round(sel.top + f * Math.max(0, sel.h - H))) : null;
  let i = 0;
  for (let y = ys ? ys[0] : 0; ys ? i < ys.length : (y < total - H / 2 && i < 30); i++, y = ys ? ys[i] : y + Math.round(H * 0.8)) {
    await evaluate(`window.scrollTo(0, ${y})`);
    await sleep(1600);
    await shot(`scroll-${String(i + 1).padStart(2, '0')}`);
  }
  const over = await evaluate('document.documentElement.scrollWidth');
  console.log(`${page}: ${i} vistas, alto ${total}px`, over > W ? `DESBORDA ${over}>${W}` : 'sin desborde', errors.length ? 'errores: ' + [...new Set(errors)].join(' || ') : 'sin errores');
} else if (MODE === 'present') {
  // Cada diapositiva de la presentación, en el tamaño de pantalla indicado
  await evaluate(demoLogin);
  await go('/admin/presentacion', 3500);
  const total = await evaluate(`document.querySelectorAll('[aria-roledescription=slide]').length && Number(document.querySelector('[aria-roledescription=slide]').getAttribute('aria-label').split('/')[1])`);
  const stage = await evaluate(`(() => { const r = document.querySelector('[aria-roledescription=carousel]').getBoundingClientRect(); return { top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width) }; })()`);
  console.log('escenario', JSON.stringify(stage), 'diapositivas', total);
  await evaluate(`window.scrollTo(0, ${Math.max(0, stage.top - 70)})`);
  for (let i = 0; i < total; i++) {
    errors = [];
    await sleep(i === 0 ? 1500 : 1900);
    const a = await evaluate(`(() => { const s = [...document.querySelectorAll('[aria-roledescription=slide]')].pop(); const st = document.querySelector('[aria-roledescription=carousel]').getBoundingClientRect();
      const kids = [...s.querySelectorAll('h2,p,li,dt,dd,figure,img')].filter((el) => el.getBoundingClientRect().height > 0);
      const cut = kids.filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > st.bottom - 56 + 1 || r.right > st.right + 1; }).map((el) => el.tagName.toLowerCase() + ':' + (el.textContent || el.getAttribute('alt') || '').trim().slice(0, 25));
      return { label: s.getAttribute('aria-label'), cut, scrollW: document.documentElement.scrollWidth }; })()`);
    await shot(`present-${String(i + 1).padStart(2, '0')}`);
    console.log(a.label, a.cut.length ? 'TAPADO POR LOS CONTROLES/FUERA: ' + a.cut.join(' | ') : 'OK', a.scrollW > W ? 'DESBORDA ' + a.scrollW : '', errors.length ? 'errores: ' + errors.join(' || ') : '');
    await evaluate(`document.querySelectorAll('[aria-roledescription=carousel] button')[document.querySelectorAll('[aria-roledescription=carousel] button').length - 1].click()`);
  }
} else {
  // Capturas limpias para la presentación (pantalla de celular, 3x)
  const SHOTS = (process.env.SHOTS || 'home:/,carta:/carta,producto:@producto,carrito:/carrito,pedido:@pedido,admin-panel:/admin,admin-pedidos:/admin/pedidos').split(',');
  let logged = false;
  for (const spec of SHOTS) {
    const [name, raw, scroll = '0'] = spec.split(':');
    const url = raw === '@producto' ? `/producto/${prep.slug}` : raw === '@pedido' ? `/pedido/${prep.order?.number}?t=${encodeURIComponent(prep.order?.token || '')}` : raw;
    if (url.startsWith('/admin') && !logged) { await evaluate(demoLogin); logged = true; }
    await go(url, url.startsWith('/admin') ? 4000 : 3000);
    // El aviso de la demostración no forma parte del panel real
    await evaluate(`document.querySelectorAll('[role=status]').forEach((el) => { if (/demostración/i.test(el.textContent)) el.remove(); })`);
    if (Number(scroll)) { await evaluate(`window.scrollTo(0, ${Number(scroll)})`); await sleep(1200); }
    await shot(name);
    console.log('captura', name);
  }
}

ws.close();
chrome.kill();
