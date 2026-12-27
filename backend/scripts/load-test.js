// Prueba de carga y concurrencia de ORIGEN, sin dependencias nuevas.
//
//   npm run test:load                         todas las fases, 300 usuarios a la vez
//   npm run test:load -- --users 1000         más usuarios simultáneos
//   npm run test:load -- --workers 4          API con 4 procesos (WEB_CONCURRENCY)
//   npm run test:load -- --only visita,wifi   solo algunas fases
//   npm run test:load -- --help               todas las opciones
//
// Qué hace:
//  1. Crea una base APARTE (origen_load; el nombre debe terminar en _load o _test) con las
//     migraciones, los datos de demostración y ~14 meses de pedidos. Tu base de trabajo no se toca.
//  2. Arranca su propia API (puerto 4100) con los límites por IP reales. Cada usuario simulado llega
//     con su propia IP (cabecera X-Forwarded-For y TRUST_PROXY=1), como pasa en internet.
//  3. Ejecuta las fases, comprueba la integridad de la base y apaga la API.
//
// Nunca se ejecuta contra producción: no acepta URL externas y se niega a usar una base con otro nombre.
'use strict';
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const BACKEND = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(BACKEND, '.env') });

const HELP = `
Prueba de carga de ORIGEN (base y API propias, nunca producción)

  --users N       usuarios simultáneos en la fase "visita" (300)
  --duration S    segundos de cada fase de usuarios (45)
  --wifi N        clientes que comparten la IP del Wi-Fi del local (25)
  --workers N     procesos de la API, como WEB_CONCURRENCY (1)
  --pool N        conexiones a PostgreSQL por proceso, como DB_POOL_MAX (10)
  --steps a,b,c   conexiones de la fase "saturacion" (250,500,1000,2000)
  --only f1,f2    fases: pedidos, visita, wifi, saturacion
  --small         sin el historial de 14 meses (más rápido)
  --db NOMBRE     base de pruebas (origen_load); debe terminar en _load o _test
  --port N        puerto de la API de pruebas (4100)
`;

// ---------- Opciones ----------
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[a.slice(2)] = true;
  else { args[a.slice(2)] = next; i++; }
}
if (args.help) { console.log(HELP); process.exit(0); }
const int = (v, d) => (v === undefined || v === true ? d : Math.max(1, parseInt(v, 10) || d));
const opt = {
  users: int(args.users, 300),
  duration: int(args.duration, 45),
  wifiUsers: int(args.wifi, 25),
  workers: int(args.workers, 1),
  pool: int(args.pool, 10),
  steps: args.steps ? String(args.steps).split(',').map(Number).filter((n) => n > 0) : [250, 500, 1000, 2000],
  only: args.only ? String(args.only).split(',').map((s) => s.trim()) : ['pedidos', 'visita', 'wifi', 'saturacion'],
  db: String(args.db || 'origen_load'),
  port: int(args.port, 4100),
  history: !args.small,
};
const die = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };
if (!/^[a-z][a-z0-9_]*_(load|test)$/.test(opt.db)) die(`La base de pruebas debe llamarse algo_load o algo_test (recibido: "${opt.db}").`);
if (process.env.NODE_ENV === 'production') die('No se ejecuta con NODE_ENV=production.');

// ---------- Entorno de la base y de la API de pruebas ----------
function dbEnv(name) {
  if (process.env.DATABASE_URL) {
    const u = new URL(process.env.DATABASE_URL);
    u.pathname = `/${name}`;
    return { DATABASE_URL: u.toString() };
  }
  return { DB_NAME: name };
}
const jwt = (process.env.JWT_SECRET || '').length >= 32 ? process.env.JWT_SECRET : crypto.randomBytes(48).toString('base64');
const baseEnv = { ...process.env, ...dbEnv(opt.db), NODE_ENV: 'development', JWT_SECRET: jwt, LOG_LEVEL: 'warn' };
Object.assign(process.env, baseEnv);
const { pool, query, one } = require('../src/config/db');
const bcrypt = require('bcryptjs');

function adminConfig() {
  const ssl = process.env.DB_SSL && process.env.DB_SSL !== 'disable' ? { rejectUnauthorized: process.env.DB_SSL === 'verify-full' } : false;
  if (process.env.DATABASE_URL) {
    const u = new URL(process.env.DATABASE_URL);
    u.pathname = '/postgres';
    return { connectionString: u.toString(), ssl };
  }
  return {
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432), user: process.env.DB_USER || 'origen_app',
    password: process.env.DB_PASSWORD || '', database: 'postgres', ssl,
  };
}

function runScript(file, extra = []) {
  const r = spawnSync(process.execPath, [file, ...extra], { cwd: BACKEND, env: baseEnv, encoding: 'utf8' });
  if (r.status !== 0) die(`${file} falló:\n${(r.stderr || r.stdout || '').slice(-1500)}`);
}

async function prepareDb() {
  const { Client } = require('pg');
  const admin = new Client(adminConfig());
  try { await admin.connect(); } catch (e) { die(`No se pudo conectar a PostgreSQL (${e.message}). Ejecuta "npm run doctor".`); }
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${opt.db}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${opt.db}"`);
  } catch (e) {
    await admin.end();
    die(`No se pudo crear la base "${opt.db}" (${e.message}).\n  El usuario de backend/.env necesita permiso para crear bases (en tu PC, el usuario postgres).`);
  }
  await admin.end();
  process.stdout.write('  · migraciones y datos de demostración… ');
  runScript('scripts/migrate.js');
  runScript('scripts/seed-reference.js');
  runScript('scripts/seed-dev.js', ['--with-history']);
  console.log('ok');
  if (opt.history) {
    process.stdout.write('  · historial de ~14 meses de un local concurrido… ');
    await growHistory();
  }
  // Existencias de sobra para las fases de usuarios (la fase "pedidos" fija las suyas)
  await query('UPDATE products SET stock = 1000000 WHERE stock IS NOT NULL');
  await query('UPDATE inventory_items SET quantity = 100000000');
  await query('ANALYZE');
  const s = await one(`SELECT (SELECT count(*) FROM orders)::int AS orders, pg_size_pretty(pg_database_size(current_database())) AS size`);
  console.log(`  · base "${opt.db}": ${s.orders.toLocaleString('es')} pedidos, ${s.size}`);
}

/** Copia el historial DEMO (60 días) hacia atrás y lo multiplica: ~110 pedidos al día durante 14 meses. */
async function growHistory() {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('ALTER TABLE orders ADD COLUMN load_src INTEGER');
    await c.query(`
      INSERT INTO orders (order_number, public_token, user_id, customer_name, customer_phone, locale, delivery_type,
                          payment_method_id, currency_code, subtotal_cents, discount_cents, delivery_fee_cents, total_cents,
                          tax_cents, tax_included, tax_region, tax_lines,
                          status, payment_status, observations, cancelled_at, created_at, updated_at, load_src)
      SELECT 'H' || lpad(nextval('order_number_seq')::text, 8, '0'), md5(random()::text || clock_timestamp()::text),
             b.user_id, b.customer_name, b.customer_phone, b.locale, b.delivery_type, b.payment_method_id, b.currency_code,
             b.subtotal_cents, b.discount_cents, b.delivery_fee_cents, b.total_cents,
             b.tax_cents, b.tax_included, b.tax_region, b.tax_lines, b.status, b.payment_status, 'HISTORIAL',
             b.cancelled_at, t.ts, t.ts, b.id
      FROM orders b
      CROSS JOIN generate_series(0, 6) k
      CROSS JOIN generate_series(1, 14) m
      CROSS JOIN LATERAL (SELECT b.created_at - (k * 60) * interval '1 day' + (random() * 120 - 60) * interval '1 minute' AS ts) t
      WHERE b.observations = 'DEMO' AND NOT (k = 0 AND m = 1) AND t.ts < now() - interval '1 hour'`);
    await c.query('ANALYZE orders');
    const copy = (table, cols, extraSelect = '') => c.query(`
      INSERT INTO ${table} (${cols.join(', ')}${extraSelect ? ', created_at' : ''})
      SELECT ${cols.map((col) => (col === 'order_id' ? 'o.id' : `x.${col}`)).join(', ')}${extraSelect}
      FROM orders o JOIN ${table} x ON x.order_id = o.load_src WHERE o.load_src IS NOT NULL`);
    await copy('order_items', ['order_id', 'product_id', 'variant_id', 'category_id', 'product_name', 'variant_name',
      'unit_price_cents', 'unit_cost_cents', 'quantity', 'discount_cents', 'subtotal_cents', 'tax_category']);
    await copy('payments', ['order_id', 'payment_method_id', 'method_type', 'amount_cents', 'currency_code', 'status',
      'cash_received_cents', 'change_cents', 'verified_by'], ', o.created_at');
    await c.query(`UPDATE payments p SET updated_at = p.created_at, verified_at = CASE WHEN p.status = 'verificado' THEN p.created_at + interval '3 minutes' END
                   FROM orders o WHERE o.id = p.order_id AND o.load_src IS NOT NULL`);
    await copy('order_status_history', ['order_id', 'from_status', 'to_status', 'changed_by', 'note'], ', o.created_at');
    await copy('stock_movements', ['order_id', 'product_id', 'inventory_item_id', 'type', 'quantity_delta', 'balance_after',
      'unit_cost_cents', 'reason'], ', o.created_at');
    await c.query('ALTER TABLE orders DROP COLUMN load_src');
    await c.query('COMMIT');
    console.log('ok');
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    die(`No se pudo generar el historial: ${e.message}`);
  } finally {
    c.release();
  }
}

// ---------- API de pruebas ----------
let api = null;
let apiLog = [];
async function startApi(extraEnv = {}) {
  apiLog = [];
  api = spawn(process.execPath, ['src/cluster.js'], {
    cwd: BACKEND,
    env: {
      ...baseEnv, PORT: String(opt.port), TRUST_PROXY: '1', WEB_CONCURRENCY: String(opt.workers),
      DB_POOL_MAX: String(opt.pool), CLIENT_URL: 'http://localhost:5173', CARD_PROVIDER: 'none', ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const collect = (buf) => { for (const line of String(buf).split('\n')) if (line.trim()) apiLog.push(line.trim()); };
  api.stdout.on('data', collect);
  api.stderr.on('data', collect);
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    const r = await raw('GET', '/health', {});
    if (r.status === 200) return;
    if (api.exitCode !== null) break;
    await sleep(300);
  }
  die(`La API de pruebas no arrancó:\n${apiLog.slice(-15).join('\n')}`);
}
async function stopApi() {
  if (!api || api.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(api.pid), '/T', '/F'], { stdio: 'ignore' });
  else api.kill('SIGTERM');
  await new Promise((r) => (api.exitCode !== null ? r() : api.once('exit', r)));
  agent.destroy();
}
// Errores internos que la API escribió en su registro (JSON por línea) o fallos sin formato
const apiErrors = () => apiLog.filter((l) => (l.startsWith('{') ? l.includes('"level":"error"') : /error/i.test(l)));

// ---------- Cliente HTTP ----------
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const think = (a, b) => sleep(rnd(a, b) * 1000);
const randomIp = () => `10.${1 + Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 256)}.${1 + Math.floor(Math.random() * 250)}`;
const phone = () => `7${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

function raw(method, urlPath, { body, ip, token, parse }) {
  return new Promise((resolve) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const headers = { accept: 'application/json', 'accept-encoding': 'gzip', 'user-agent': 'origen-load-test', 'x-forwarded-for': ip || '10.0.0.1' };
    if (data) { headers['content-type'] = 'application/json'; headers['content-length'] = data.length; }
    if (token) headers.authorization = `Bearer ${token}`;
    const t0 = performance.now();
    const req = http.request({ host: '127.0.0.1', port: opt.port, path: `/api/v1${urlPath}`, method, headers, agent, timeout: 30000 }, (res) => {
      const chunks = [];
      let bytes = 0;
      res.on('data', (c) => { bytes += c.length; if (parse) chunks.push(c); });
      res.on('end', () => {
        const out = { status: res.statusCode, ms: performance.now() - t0, bytes };
        if (parse) {
          try {
            let buf = Buffer.concat(chunks);
            if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf);
            out.json = JSON.parse(buf.toString('utf8'));
          } catch { /* respuesta no JSON */ }
        }
        resolve(out);
      });
      res.on('error', (e) => resolve({ status: 0, ms: performance.now() - t0, error: e.code || e.message }));
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })));
    req.on('error', (e) => resolve({ status: 0, ms: performance.now() - t0, error: e.code || e.message, reused: req.reusedSocket }));
    if (data) req.write(data);
    req.end();
  });
}

// Estadísticas de la fase en curso, por tipo de petición
let stats = new Map();
let errorSamples = [];
function bucket(label) {
  if (!stats.has(label)) stats.set(label, { n: 0, ok: 0, biz: 0, limited: 0, err: 0, net: 0, retries: 0, bytes: 0, lat: [] });
  return stats.get(label);
}
async function call(label, method, urlPath, o = {}) {
  let r = await raw(method, urlPath, o);
  // Un navegador reintenta una vez si el servidor cerró la conexión reutilizada justo antes
  if (r.status === 0 && r.reused && r.error === 'ECONNRESET' && method === 'GET') { bucket(label).retries++; r = await raw(method, urlPath, o); }
  const b = bucket(label);
  b.n++;
  b.lat.push(r.ms);
  b.bytes += r.bytes || 0;
  if (r.status >= 200 && r.status < 300) b.ok++;
  else if (r.status === 429) b.limited++;
  else if ([400, 404, 409].includes(r.status)) b.biz++;
  else {
    if (r.status === 0) b.net++; else b.err++;
    if (errorSamples.length < 8) errorSamples.push(`${label}: ${r.status || r.error} ${method} ${urlPath}`);
  }
  return r;
}
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0);
function report(title, seconds) {
  console.log(`\n  ${title}`);
  const rows = [];
  let total = 0;
  const sum = { n: 0, ok: 0, biz: 0, limited: 0, err: 0, net: 0 };
  for (const [label, b] of stats) {
    const s = b.lat.slice().sort((x, y) => x - y);
    total += b.n;
    for (const k of Object.keys(sum)) sum[k] += b[k];
    rows.push({
      'petición': label, total: b.n, ok: b.ok, 'rechazo normal': b.biz, 'bloqueado (429)': b.limited, errores: b.err + b.net,
      p50: `${Math.round(pct(s, 50))} ms`, p95: `${Math.round(pct(s, 95))} ms`, p99: `${Math.round(pct(s, 99))} ms`,
      'KB/resp': b.n ? (b.bytes / b.n / 1024).toFixed(1) : '0',
    });
  }
  console.table(rows);
  console.log(`  ${total.toLocaleString('es')} peticiones en ${seconds.toFixed(0)} s → ${(total / seconds).toFixed(0)} req/s`);
  if (errorSamples.length) console.log(`  Ejemplos de error: ${errorSamples.join(' | ')}`);
  const out = { ...sum, rps: total / seconds, labels: Object.fromEntries([...stats].map(([k, b]) => {
    const s = b.lat.slice().sort((x, y) => x - y);
    return [k, { p95: pct(s, 95), p99: pct(s, 99) }];
  })) };
  stats = new Map();
  errorSamples = [];
  return out;
}

// ---------- Datos que usan los usuarios simulados ----------
let catalog = [];
let categories = [];
let cashMethodId = null;
async function loadCatalog() {
  const p = await raw('GET', '/products?limit=200', { parse: true });
  const c = await raw('GET', '/categories', { parse: true });
  const m = await raw('GET', '/payments/methods', { parse: true });
  catalog = (p.json?.products || []).filter((x) => x.available !== false);
  categories = (c.json?.categories || []).map((x) => x.slug);
  cashMethodId = (m.json?.paymentMethods || []).find((x) => x.type === 'cash' && x.active)?.id;
  if (!catalog.length || !cashMethodId) die('La base de pruebas no tiene productos o el pago en efectivo está inactivo.');
}
const line = (p, quantity = 1 + Math.floor(Math.random() * 2)) => ({
  product_id: p.id, ...(p.variants?.length ? { variant_id: p.variants[0].id } : {}), quantity,
});
const cart = () => Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => line(pick(catalog)));
const orderBody = (items, note = 'LOADTEST') => ({
  customerName: 'Cliente de prueba', customerPhone: phone(), deliveryType: 'pickup', paymentMethodId: cashMethodId,
  items, observations: note, acceptTerms: true,
});

// ---------- Usuario que visita la web (con pausas de lectura, como una persona) ----------
async function visitor(until, { sharedIp, quoteRate, orderRate }) {
  const alive = () => Date.now() < until;
  while (alive()) {
    const ip = sharedIp || randomIp();
    const o = { ip };
    // Portada: el navegador pide todo esto a la vez
    await Promise.all([
      call('portada', 'GET', '/settings', o), call('portada', 'GET', '/categories', o), call('portada', 'GET', '/promotions', o),
      call('portada', 'GET', '/products?featured=true&limit=12', o), call('portada', 'GET', '/products?sort=popular&limit=8', o),
    ]);
    await think(2, 6); if (!alive()) break;
    await call('carta', 'GET', Math.random() < 0.5 ? '/products?sort=recommended' : `/products?category=${pick(categories)}&sort=recommended`, o);
    await think(2, 6); if (!alive()) break;
    const p = pick(catalog);
    await Promise.all([call('producto', 'GET', `/products/${p.slug}`, o), call('producto', 'GET', `/products?category=${p.category_slug}&limit=5`, o)]);
    await think(2, 5); if (!alive()) break;
    if (Math.random() < quoteRate) {
      // Carrito y checkout: el total siempre lo calcula el servidor
      const items = cart();
      await call('carrito', 'POST', '/orders/quote', { ...o, body: { deliveryType: 'pickup', items } });
      await think(2, 5); if (!alive()) break;
      await Promise.all([call('carrito', 'GET', '/payments/methods', o), call('carrito', 'POST', '/orders/quote', { ...o, body: { deliveryType: 'pickup', items } })]);
      await think(4, 10); if (!alive()) break;
      if (Math.random() < orderRate) {
        const r = await call('pedir', 'POST', '/orders', { ...o, body: orderBody(items), parse: true });
        const ord = r.json?.order;
        if (r.status === 201 && ord) {
          // La página del pedido consulta el estado cada 20 s mientras el cliente espera
          for (let i = 0; i < 3 && alive(); i++) {
            await call('seguimiento', 'GET', `/orders/track/${ord.order_number}?token=${ord.public_token}`, o);
            await think(15, 25);
          }
        }
      }
    }
    await think(3, 10);
  }
}

/** Cliente sentado a la mesa: mira la carta, pide y se queda esperando con la página del pedido abierta. */
async function tableCustomer(until, ip) {
  const alive = () => Date.now() < until;
  const o = { ip };
  await Promise.all([
    call('portada', 'GET', '/settings', o), call('portada', 'GET', '/categories', o), call('portada', 'GET', '/promotions', o),
    call('portada', 'GET', '/products?featured=true&limit=12', o), call('portada', 'GET', '/products?sort=popular&limit=8', o),
  ]);
  for (let orders = 0; orders < 2 && alive(); orders++) {
    await think(3, 8); if (!alive()) break;
    await call('carta', 'GET', `/products?category=${pick(categories)}&sort=recommended`, o);
    await think(3, 8); if (!alive()) break;
    await call('producto', 'GET', `/products/${pick(catalog).slug}`, o);
    await think(2, 5); if (!alive()) break;
    const items = cart();
    await call('carrito', 'POST', '/orders/quote', { ...o, body: { deliveryType: 'pickup', items } });
    await think(2, 5); if (!alive()) break;
    await Promise.all([call('carrito', 'GET', '/payments/methods', o), call('carrito', 'POST', '/orders/quote', { ...o, body: { deliveryType: 'pickup', items } })]);
    await think(3, 8); if (!alive()) break;
    const r = await call('pedir', 'POST', '/orders', { ...o, body: orderBody(items), parse: true });
    const ord = r.json?.order;
    if (!ord) break;
    // Espera su pedido con la página abierta (consulta cada 20 s); 3 de cada 10 piden algo más después
    const more = Math.random() < 0.3;
    for (let i = 0; alive() && !(more && orders === 0 && i === 3); i++) {
      await think(18, 22); if (!alive()) break;
      await call('seguimiento', 'GET', `/orders/track/${ord.order_number}?token=${ord.public_token}`, o);
    }
  }
}

// ---------- Personal en el panel (cajero y gerente) ----------
async function staffLogin() {
  const pass = crypto.randomBytes(18).toString('base64url');
  const email = `carga-${crypto.randomBytes(4).toString('hex')}@origen.test`;
  await query(`INSERT INTO users (name, email, password_hash, role) VALUES ('Gerente de prueba', $1, $2, 'manager')`, [email, await bcrypt.hash(pass, 10)]);
  const r = await raw('POST', '/auth/login', { body: { email, password: pass }, ip: randomIp(), parse: true });
  if (!r.json?.token) die(`No se pudo iniciar sesión con el gerente de prueba (HTTP ${r.status}).`);
  return r.json.token;
}
async function staff(until, token, role) {
  const o = { token, ip: randomIp() };
  const today = new Date().toISOString().slice(0, 10);
  while (Date.now() < until) {
    if (role === 'cajero') {
      // Cobra en efectivo el pedido pendiente más antiguo y lo pasa a preparación (cada escritura vacía la caché pública)
      const list = await call('panel: pagos', 'GET', '/payments?status=pendiente&limit=20', { ...o, parse: true });
      const pay = list.json?.payments?.[0];
      if (pay) {
        await call('panel: cobrar', 'PUT', `/payments/${pay.id}/review`, { ...o, body: { decision: 'verificado', cash_received_cents: pay.amount_cents } });
        await call('panel: cobrar', 'PUT', `/orders/${pay.order_id}/status`, { ...o, body: { status: 'en_preparacion' } });
      }
      await think(3, 6);
    } else {
      await Promise.all([call('panel: pedidos', 'GET', '/orders?limit=50', o), call('panel: resumen', 'GET', `/analytics/summary?period=monthly&date=${today}`, o)]);
      await think(10, 20);
      if (Math.random() < 0.3) await call('panel: resumen', 'GET', `/analytics/summary?period=annual&date=${today}`, o);
    }
  }
}

// ---------- Fases ----------
const results = {};
const ok = (cond, msg) => { console.log(`  ${cond ? '✔' : '✖'} ${msg}`); if (!cond) results.failed = (results.failed || 0) + 1; return cond; };

async function phaseOrders() {
  console.log('\n▶ Fase "pedidos": muchas personas compran lo mismo en el mismo segundo');
  const tracked = await one(`SELECT id FROM products WHERE stock IS NOT NULL AND active AND available
                             AND id = ANY($1::int[]) ORDER BY id LIMIT 1`, [catalog.map((x) => x.id)]);
  if (!tracked) die('Ningún producto de la carta controla stock: no se puede probar la venta simultánea.');
  const p = catalog.find((x) => x.id === tracked.id);
  const STOCK = 400; const BUYERS = 300; const QTY = 2;
  await query('UPDATE products SET stock = $2 WHERE id = $1', [p.id, STOCK]);
  const t0 = Date.now();
  const res = await Promise.all(Array.from({ length: BUYERS }, () =>
    call('pedido simultáneo', 'POST', '/orders', { ip: randomIp(), body: orderBody([line(p, QTY)], 'LOADTEST-STOCK') })));
  const accepted = res.filter((r) => r.status === 201).length;
  const rejected = res.filter((r) => r.status === 409).length;
  report(`${BUYERS} compras de ${QTY} unidades de "${p.name}" con ${STOCK} en stock`, (Date.now() - t0) / 1000);
  const after = await one('SELECT stock FROM products WHERE id = $1', [p.id]);
  const sold = await one(`SELECT COALESCE(SUM(i.quantity), 0)::int AS units, COUNT(DISTINCT o.id)::int AS orders
                          FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.observations = 'LOADTEST-STOCK'`);
  ok(accepted === STOCK / QTY, `aceptados exactamente ${STOCK / QTY} pedidos (${accepted}); rechazados por falta de stock: ${rejected}`);
  ok(Number(after.stock) === 0 && sold.units === STOCK, `stock final 0 (${after.stock}) y ${STOCK} unidades vendidas (${sold.units}): nada vendido de más`);
  await query('UPDATE products SET stock = 1000000 WHERE id = $1', [p.id]);

  console.log('\n▶ Pedidos seguidos durante 15 s (50 cajas a la vez, productos variados)');
  const until = Date.now() + 15000;
  const t1 = Date.now();
  await Promise.all(Array.from({ length: 50 }, async () => {
    while (Date.now() < until) await call('crear pedido', 'POST', '/orders', { ip: randomIp(), body: orderBody(cart()) });
  }));
  const r = report('Capacidad de escritura', (Date.now() - t1) / 1000);
  results.ordersPerSecond = Math.round(r.rps);
  ok(r.err + r.net === 0, `0 errores al crear pedidos (${Math.round(r.rps)} pedidos/s)`);
}

async function phaseUsers(name, users, cfg, withStaff) {
  const until = Date.now() + opt.duration * 1000;
  const ramp = Math.min(10000, opt.duration * 250);
  const t0 = Date.now();
  const tasks = Array.from({ length: users }, (_, i) => sleep((ramp * i) / users)
    .then(() => (cfg.table ? tableCustomer(until, cfg.sharedIp) : visitor(until, cfg))));
  if (withStaff) {
    const tokens = await Promise.all([staffLogin(), staffLogin()]);
    tasks.push(staff(until, tokens[0], 'cajero'), staff(until, tokens[1], 'gerente'));
  }
  await Promise.all(tasks);
  return report(name, (Date.now() - t0) / 1000);
}

async function phaseVisit() {
  console.log(`\n▶ Fase "visita": ${opt.users} personas a la vez navegan, piden y siguen su pedido; el cajero cobra y el gerente mira el panel`);
  const r = await phaseUsers(`${opt.users} usuarios durante ${opt.duration} s (cada uno con su IP)`, opt.users, { quoteRate: 0.6, orderRate: 0.5 }, true);
  results.visit = r;
  ok(r.err + r.net === 0, `0 errores del servidor o de red (${r.err + r.net})`);
  ok(r.limited === 0, `nadie bloqueado por los límites por IP (${r.limited} respuestas 429)`);
  const slow = Object.entries(r.labels).filter(([, v]) => v.p95 > 1000).map(([k, v]) => `${k} ${Math.round(v.p95)} ms`);
  ok(slow.length === 0, `el 95 % de las respuestas en menos de 1 s${slow.length ? ` (lentas: ${slow.join(', ')})` : ''}`);
}

async function phaseWifi() {
  console.log(`\n▶ Fase "wifi": ${opt.wifiUsers} clientes en las mesas piden por el Wi-Fi del local (todos con la MISMA IP pública) y esperan su pedido`);
  const r = await phaseUsers(`${opt.wifiUsers} clientes con una sola IP durante ${opt.duration} s`, opt.wifiUsers, { sharedIp: '10.250.0.1', table: true }, false);
  results.wifi = r;
  ok(r.err + r.net === 0, `0 errores del servidor o de red (${r.err + r.net})`);
  ok(r.limited === 0, `ningún cliente del local bloqueado por compartir IP (${r.limited} respuestas 429)`);
}

async function phaseSaturation() {
  console.log('\n▶ Fase "saturacion": conexiones pidiendo sin pausa la portada hasta encontrar el límite');
  await stopApi();
  // Solo aquí se sube el límite general: desde una sola PC no hay otra forma de saturar la API
  await startApi({ RATE_LIMIT_GENERAL_PER_MIN: '1000000000' });
  const paths = ['/settings', '/categories', '/promotions', '/products?featured=true&limit=12', '/products?sort=popular&limit=8', '/products?sort=recommended'];
  results.saturation = [];
  for (const conns of opt.steps) {
    const until = Date.now() + 15000;
    const t0 = Date.now();
    await Promise.all(Array.from({ length: conns }, async () => {
      const ip = randomIp();
      while (Date.now() < until) await call(`${conns} conexiones`, 'GET', pick(paths), { ip });
    }));
    const r = report(`${conns} conexiones sin pausa, 15 s`, (Date.now() - t0) / 1000);
    const l = r.labels[`${conns} conexiones`];
    results.saturation.push({ conns, rps: Math.round(r.rps), p99: Math.round(l.p99), errors: r.err + r.net });
  }
}

async function integrity() {
  console.log('\n▶ Integridad de la base después de la carga');
  const neg = await one('SELECT (SELECT count(*) FROM products WHERE stock < 0)::int + (SELECT count(*) FROM inventory_items WHERE quantity < 0)::int AS n');
  ok(neg.n === 0, `sin existencias negativas (${neg.n})`);
  const dup = await one('SELECT count(*)::int AS n FROM (SELECT order_number FROM orders GROUP BY 1 HAVING count(*) > 1) d');
  ok(dup.n === 0, `sin números de pedido repetidos (${dup.n})`);
  const t = await one(`SELECT count(*)::int AS orders,
      count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id))::int AS no_items,
      count(*) FILTER (WHERE (SELECT count(*) FROM payments p WHERE p.order_id = o.id) <> 1)::int AS bad_payments,
      -- subtotal = precio × cantidad (antes de descuentos); total − envío − impuesto = suma de las líneas ya descontadas
      count(*) FILTER (WHERE o.subtotal_cents <> (SELECT COALESCE(SUM(i.unit_price_cents * i.quantity), 0) FROM order_items i WHERE i.order_id = o.id)
                          OR o.total_cents - o.delivery_fee_cents - CASE WHEN o.tax_included THEN 0 ELSE o.tax_cents END <> (SELECT COALESCE(SUM(i.subtotal_cents), 0) FROM order_items i WHERE i.order_id = o.id))::int AS bad_totals,
      -- Solo descuentan inventario los productos con stock propio o con receta
      count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM stock_movements m WHERE m.order_id = o.id AND m.type = 'venta')
                         AND EXISTS (SELECT 1 FROM order_items i JOIN products p ON p.id = i.product_id WHERE i.order_id = o.id
                                     AND (p.stock IS NOT NULL OR EXISTS (SELECT 1 FROM product_components c WHERE c.product_id = p.id))))::int AS no_moves
    FROM orders o WHERE o.observations LIKE 'LOADTEST%'`);
  ok(t.no_items === 0 && t.bad_payments === 0, `${t.orders.toLocaleString('es')} pedidos de prueba completos: con líneas y un pago cada uno`);
  ok(t.bad_totals === 0, `los totales de cada pedido cuadran con sus líneas (${t.bad_totals} distintos)`);
  ok(t.no_moves === 0, `cada pedido descontó su inventario (${t.no_moves} sin movimiento)`);
  const errs = apiErrors();
  ok(errs.length === 0, `la API no registró errores internos${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`);
}

// ---------- Programa ----------
async function main() {
  console.log(`\nORIGEN · prueba de carga (${opt.workers} proceso(s) de API, ${opt.pool} conexiones a la BD por proceso)`);
  const env = require('../src/config/env');
  console.log(`Límites por IP en uso: ${env.RATE_LIMIT_GENERAL_PER_MIN}/min en general y ${env.RATE_LIMIT_ORDERS_PER_IP} pedidos cada 10 min (backend/.env o valores por defecto)`);
  console.log('Preparando la base de pruebas (tu base de trabajo no se toca)…');
  await prepareDb();
  await startApi();
  await loadCatalog();
  const phases = { pedidos: phaseOrders, visita: phaseVisit, wifi: phaseWifi, saturacion: phaseSaturation };
  for (const name of opt.only) {
    if (!phases[name]) die(`Fase desconocida: ${name}`);
    if (name === 'saturacion') continue; // al final: reinicia la API con otro límite
    await phases[name]();
  }
  await integrity();
  if (opt.only.includes('saturacion')) await phaseSaturation();
  await stopApi();
  await pool.end();
  console.log(results.failed ? `\n✖ ${results.failed} comprobación(es) fallaron.` : '\n✔ Todas las comprobaciones pasaron.');
  if (args.json) console.log(`\nJSON ${JSON.stringify(results)}`);
  process.exit(results.failed ? 1 : 0);
}

process.on('SIGINT', async () => { await stopApi().catch(() => {}); process.exit(130); });
main().catch(async (e) => {
  console.error(e);
  await stopApi().catch(() => {});
  process.exit(1);
});
