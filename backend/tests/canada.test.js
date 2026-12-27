// Operación en Canadá: impuestos, factura, Stripe, chat con traspaso a una persona, buzón y doble factor.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { pool, resetDatabase, createUser } = require('./helpers');

let app;
const ctx = {};
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const pdf = (r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); };
const order = (over = {}) => request(app).post('/api/orders').send({
  customerName: 'Ana Prueba', customerPhone: '+1 416 555 0100', deliveryType: 'pickup', paymentMethodId: ctx.cashId, acceptTerms: true,
  items: [{ product_id: ctx.drink, quantity: 1 }], ...over,
});

test.before(async () => {
  await resetDatabase();
  app = require('../src/app');
  ctx.manager = await createUser('manager', 'manager@test.local');
  ctx.token = (await request(app).post('/api/auth/login').send({ email: ctx.manager.email, password: ctx.manager.password })).body.token;
  const cat = (await pool.query("INSERT INTO categories (name, slug) VALUES ('Cafés', 'cafes') RETURNING id")).rows[0].id;
  const product = async (name, cents, tax) => (await pool.query(
    'INSERT INTO products (category_id, name, slug, price_cents, tax_category) VALUES ($1,$2,$3,$4,$5) RETURNING id', [cat, name, name.toLowerCase(), cents, tax])).rows[0].id;
  ctx.drink = await product('Mocaccino', 375, 'prepared');
  ctx.bar = await product('Tableta', 950, 'standard');
  ctx.beans = await product('Granos', 2100, 'zero');
  ctx.cashId = (await pool.query("SELECT id FROM payment_methods WHERE type = 'cash'")).rows[0].id;
  ctx.cardId = (await pool.query("SELECT id FROM payment_methods WHERE type = 'card'")).rows[0].id;
});
test.after(() => pool.end());

test('impuestos: tasas por provincia, tasa 0 %, regla de CA$4 de Ontario y precios con impuesto incluido', () => {
  const { compute, cashAmount } = require('../src/services/taxService');
  const on = { tax_enabled: 'true', province: 'ON', prices_include_tax: 'false' };
  const line = (tax_category, amount_cents) => ({ tax_category, amount_cents });
  assert.deepEqual(compute({ lines: [line('standard', 1000)], settings: on }).lines, [{ code: 'HST', rate: '13', base_cents: 1000, amount_cents: 130 }]);
  assert.equal(compute({ lines: [line('zero', 2100)], deliveryFeeCents: 500, settings: on }).tax_cents, 0, 'solo tasa 0 %: tampoco paga el envío');
  assert.equal(compute({ lines: [line('prepared', 400)], settings: on }).tax_cents, 20, 'preparado hasta CA$4: solo el 5 %');
  assert.equal(compute({ lines: [line('prepared', 401)], settings: on }).tax_cents, 52, 'más de CA$4: 13 %');
  const qc = compute({ lines: [line('standard', 1000)], settings: on, region: 'QC' });
  assert.deepEqual(qc.lines.map((l) => [l.code, l.amount_cents]), [['GST', 50], ['QST', 100]]);
  assert.equal(compute({ lines: [line('standard', 1000)], settings: on, region: 'AB' }).tax_cents, 50);
  const inc = compute({ lines: [line('standard', 1130)], settings: { ...on, prices_include_tax: 'true' } });
  assert.deepEqual([inc.tax_cents, inc.lines[0].base_cents], [130, 1000]);
  assert.equal(compute({ lines: [line('standard', 1000)], settings: { ...on, tax_enabled: 'false' } }).tax_cents, 0);
  assert.deepEqual([cashAmount(1072, 'CAD'), cashAmount(1073, 'CAD'), cashAmount(1078, 'CAD')], [1070, 1075, 1080]);
});

test('impuestos: solo se activan con número de GST/HST y quedan guardados en el pedido', async () => {
  let res = await request(app).put('/api/settings').set(auth(ctx.token)).send({ tax_enabled: 'true' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'tax_id_required');
  res = await request(app).put('/api/settings').set(auth(ctx.token)).send({ tax_id: '123456789 RT0001', tax_enabled: 'true', province: 'ON' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  res = await order({ items: [{ product_id: ctx.bar, quantity: 2 }, { product_id: ctx.beans, quantity: 1 }] });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const o = res.body.order;
  assert.deepEqual([o.subtotal_cents, o.tax_cents, o.total_cents, o.tax_region], [4000, 247, 4247, 'ON']);
  assert.equal(o.cash_total_cents, 4245);
  assert.equal(o.ticket_number, o.order_number.replace('ORD', 'INV'));
  // Cambiar la configuración después no altera el pedido
  await request(app).put('/api/settings').set(auth(ctx.token)).send({ province: 'AB' });
  res = await request(app).get(`/api/orders/${o.id}`).set(auth(ctx.token));
  assert.equal(res.body.order.tax_cents, 247);
  await request(app).put('/api/settings').set(auth(ctx.token)).send({ province: 'ON' });
  // En efectivo se cobra redondeado a 5 centavos
  res = await request(app).put(`/api/payments/${o.payments[0].id}/review`).set(auth(ctx.token)).send({ decision: 'verificado', cash_received_cents: 5000 });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.payment.change_cents, 755);
  ctx.paid = o;
});

test('factura PDF y reporte de impuestos: privados para el cliente y el personal', async () => {
  const url = `/api/orders/${ctx.paid.id}/invoice.pdf`;
  assert.equal((await request(app).get(url)).status, 403);
  for (const locale of ['es', 'en', 'fr']) {
    const res = await request(app).get(url).query({ token: ctx.paid.public_token, locale }).buffer(true).parse(pdf);
    assert.equal(res.status, 200);
    assert.equal(res.body.subarray(0, 5).toString(), '%PDF-');
  }
  const res = await request(app).get('/api/reports/taxes/xlsx').set(auth(ctx.token)).query({ period: 'monthly' }).buffer(true).parse(pdf);
  assert.equal(res.status, 200);
  const { build } = require('../src/services/reportService');
  const report = await build('taxes', { period: 'monthly' }, { name: 'x', email: 'x' });
  assert.deepEqual(report.rows.map((r) => [r.region, r.tax, Number(r.base_cents), Number(r.tax_cents)]), [['ON', 'HST 13 %', 1900, 247]]);
});

test('impuestos: el resumen del panel separa ventas, impuesto cobrado y el límite de CA$30.000', async () => {
  assert.equal((await request(app).get('/api/analytics/taxes')).status, 401);
  const res = await request(app).get('/api/analytics/taxes').set(auth(ctx.token)).query({ period: 'quarterly' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { lines, collected_cents, registered, tax_id, threshold_cents, currency } = res.body;
  assert.equal(collected_cents, lines.reduce((sum, l) => sum + l.tax_cents, 0));
  assert.deepEqual([registered, tax_id, threshold_cents, currency], [true, '123456789 RT0001', 3000000, 'CAD']);
});

test('tarea diaria: solo con la clave secreta', async () => {
  const call = (value) => request(app).get('/api/v1/cron/daily').set(value ? { Authorization: value } : {});
  assert.equal((await call('Bearer algo')).status, 404, 'sin CRON_SECRET la ruta no existe');
  process.env.CRON_SECRET = 'solo-para-esta-prueba-1234';
  try {
    assert.equal((await call()).status, 401);
    assert.equal((await call('Bearer otra-clave')).status, 401);
    const res = await call('Bearer solo-para-esta-prueba-1234');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.ok, true);
  } finally { delete process.env.CRON_SECRET; }
});

test('Stripe: solo un aviso firmado confirma el pago, una sola vez y por el importe exacto', async () => {
  const env = require('../src/config/env');
  Object.assign(env, { STRIPE_SECRET_KEY: 'sk_test_prueba', STRIPE_WEBHOOK_SECRET: 'whsec_prueba' });
  const hook = express();
  hook.post('/hook', express.raw({ type: 'application/json' }), require('../src/routes/stripeWebhook'));
  hook.use((err, req, res, _next) => res.status(err.status || 500).json({ code: err.code }));
  const stripe = require('stripe')('sk_test_prueba');
  const send = (event, secret = 'whsec_prueba') => {
    const payload = JSON.stringify(event);
    return request(hook).post('/hook').set('Content-Type', 'application/json')
      .set('Stripe-Signature', stripe.webhooks.generateTestHeaderString({ payload, secret })).send(payload);
  };
  await pool.query('UPDATE payment_methods SET active = TRUE WHERE id = $1', [ctx.cardId]);
  const create = async () => {
    const o = (await order({ paymentMethodId: ctx.cardId })).body.order;
    await pool.query("UPDATE payments SET gateway = 'stripe' WHERE order_id = $1", [o.id]);
    return o;
  };
  const event = (id, o, amount = o.total_cents) => ({ id, object: 'event', type: 'checkout.session.completed', data: { object: {
    id: 'cs_1', payment_status: 'paid', amount_total: amount, currency: 'cad', payment_intent: 'pi_1', metadata: { payment_id: String(o.payments[0].id) } } } });
  const state = async (o) => (await pool.query('SELECT status, payment_status FROM orders WHERE id = $1', [o.id])).rows[0];

  const a = await create();
  assert.equal((await send(event('evt_1', a), 'whsec_otro')).status, 400);
  assert.equal((await state(a)).payment_status, 'pendiente', 'una firma falsa no confirma nada');
  assert.equal((await send(event('evt_1', a))).status, 200);
  assert.equal((await send(event('evt_1', a))).status, 200);
  assert.deepEqual(await state(a), { status: 'confirmado', payment_status: 'pagado' });
  const b = await create();
  await send(event('evt_2', b, 1));
  assert.equal((await state(b)).payment_status, 'en_verificacion', 'un importe distinto lo revisa una persona');
});

test('chat: responde con datos reales y pasa a una persona cuando hace falta', async () => {
  await request(app).put('/api/settings').set(auth(ctx.token)).send({ delivery_enabled: 'true', address: '92 Front St E' });
  await pool.query("INSERT INTO delivery_zones (name, cost_cents, estimated_time_minutes) VALUES ('Yorkville', 599, 35)");
  const say = (message, token, locale = 'es') => request(app).post('/api/chat/messages').send({ message, token, locale });
  const last = (r) => r.body.messages.at(-1);

  let res = await say('¿A qué zonas entregan?');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.match(last(res).body, /Yorkville.*5\.99/);
  const { token } = res.body;
  assert.match(last(await say('cuanto cuesta el mocachino', token)).body, /Mocaccino.*3\.75/, 'perdona errores de escritura');
  assert.match(last(await say('where are you?', undefined, 'en')).body, /92 Front St E/);
  assert.match(last(await say('Quels sont vos horaires ?', undefined, 'fr')).body, /Horaires du jour/);

  assert.equal((await say('asdf qwer', token)).body.chat.status, 'bot');
  res = await say('zxcv uiop', token);
  assert.equal(res.body.chat.status, 'waiting', 'dos veces sin entender: pasa al equipo');
  const count = res.body.messages.length;
  res = await say('¿hola?', token);
  assert.equal(res.body.messages.length, count + 1, 'el asistente ya no responde');

  assert.equal((await request(app).get('/api/chat')).status, 401);
  const inbox = await request(app).get('/api/chat').set(auth(ctx.token)).query({ status: 'waiting' });
  assert.equal(inbox.body.chats.length, 1);
  assert.equal(inbox.body.chats[0].token, undefined, 'el token de la persona no sale al panel');
  assert.ok((await request(app).get('/api/staff/pending').set(auth(ctx.token))).body.pending.chats >= 1);
  const id = inbox.body.chats[0].id;
  assert.equal((await request(app).post(`/api/chat/${id}/reply`).set(auth(ctx.token)).send({ message: 'Hola, soy del equipo' })).status, 201);
  res = await request(app).post('/api/chat/sync').send({ token, after: 0 });
  assert.equal(res.body.chat.status, 'staff');
  assert.deepEqual([last(res).sender, last(res).body], ['staff', 'Hola, soy del equipo']);
  assert.equal((await request(app).post('/api/chat/sync').send({ token: 'x'.repeat(32) })).status, 404);
  // Campo trampa para robots
  assert.equal((await request(app).post('/api/chat/messages').send({ message: 'spam', website: 'http://x' })).status, 400);
});

test('buzón: cualquiera escribe, solo el personal lee y lo resuelve', async () => {
  const res = await request(app).post('/api/feedback').send({ kind: 'queja', message: 'El café llegó frío', name: 'Luis', contact: 'luis@test.local' });
  assert.equal(res.status, 201);
  assert.equal((await request(app).get('/api/feedback')).status, 401);
  const list = await request(app).get('/api/feedback').set(auth(ctx.token)).query({ status: 'nuevo' });
  assert.equal(list.body.feedback[0].message, 'El café llegó frío');
  const upd = await request(app).put(`/api/feedback/${res.body.id}`).set(auth(ctx.token)).send({ status: 'resuelto', staff_note: 'Se devolvió el envío' });
  assert.deepEqual([upd.body.feedback.status, upd.body.feedback.handled_by], ['resuelto', ctx.manager.id]);
});

test('doble factor: código obligatorio, de un solo uso, y códigos de respaldo', async () => {
  const totp = require('../src/services/totpService');
  // Vector oficial del RFC 6238 (SHA-1, segundo 59)
  assert.equal(totp.codeAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082');
  const start = await request(app).post('/api/auth/me/2fa/start').set(auth(ctx.token));
  assert.equal(start.status, 200, JSON.stringify(start.body));
  const now = Math.floor(Date.now() / 30000);
  const stored = (await pool.query('SELECT totp_secret FROM users WHERE id = $1', [ctx.manager.id])).rows[0].totp_secret;
  assert.ok(!stored.includes(start.body.secret), 'el secreto se guarda cifrado');
  const enabled = await request(app).post('/api/auth/me/2fa/enable').set(auth(ctx.token)).send({ code: totp.codeAt(start.body.secret, now) });
  assert.equal(enabled.status, 200, JSON.stringify(enabled.body));
  assert.equal(enabled.body.backup_codes.length, 8);

  const login = (code) => request(app).post('/api/auth/login').send({ email: ctx.manager.email, password: ctx.manager.password, code });
  assert.equal((await login()).body.code, 'totp_required');
  assert.equal((await login(totp.codeAt(start.body.secret, now))).body.code, 'totp_invalid', 'un código ya usado no sirve');
  assert.equal((await login(totp.codeAt(start.body.secret, now + 1))).status, 200);
  assert.equal((await login(enabled.body.backup_codes[0])).status, 200);
  assert.equal((await login(enabled.body.backup_codes[0])).status, 401, 'cada código de respaldo se gasta');
  assert.equal((await request(app).post('/api/auth/me/2fa/disable').set(auth(ctx.token)).send({ password: 'otra' })).status, 400);
});

test('almacenamiento en la base de datos: guarda, sirve y borra', async () => {
  const { execFileSync } = require('node:child_process');
  const script = `
    const s = require('./src/services/storageService'); const { pool } = require('./src/config/db'); const { PNG_1PX } = require('./tests/helpers');
    (async () => { const img = await s.saveImage({ buffer: PNG_1PX }); const back = await s.read('public', img.key);
      const other = await s.read('private', img.key); await s.remove('public', img.key);
      process.stdout.write(JSON.stringify([s.driverName, back.buffer.equals(PNG_1PX), back.mime, other, await s.read('public', img.key), img.url.startsWith('/uploads/public/')])); await pool.end(); })();`;
  const out = execFileSync(process.execPath, ['-e', script], { cwd: require('node:path').join(__dirname, '..'), env: { ...process.env, STORAGE_DRIVER: 'db' } });
  assert.deepEqual(JSON.parse(out), ['db', true, 'image/png', null, null, true]);
});

test('Vercel: la API carga sin require() de módulos ES', () => {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, ['--no-experimental-require-module', '-e', "require('./src/app'); process.exit(0)"],
    { cwd: require('node:path').join(__dirname, '..'), env: process.env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
