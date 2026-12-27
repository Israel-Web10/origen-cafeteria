// Pruebas de integración HTTP reales (Express + PostgreSQL de pruebas).
const test = require('node:test');
const assert = require('node:assert/strict');
const { pool, resetDatabase, createUser, PNG_1PX } = require('./helpers');
const request = require('supertest');

let app;
const ctx = {};

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.token;
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });

function orderBody(over = {}) {
  return {
    customerName: 'Ana Pérez', customerPhone: '+591 71234567', deliveryType: 'pickup',
    paymentMethodId: ctx.cashId, items: [{ product_id: ctx.espressoId, quantity: 2 }], acceptTerms: true, ...over,
  };
}

test.before(async () => {
  await resetDatabase();
  app = require('../src/app');
  ctx.admin = await createUser('admin', 'admin@test.local');
  ctx.manager = await createUser('manager', 'manager@test.local');
  ctx.client = await createUser('client', 'client@test.local');
  ctx.adminToken = await login(ctx.admin.email, ctx.admin.password);
  ctx.managerToken = await login(ctx.manager.email, ctx.manager.password);
  ctx.clientToken = await login(ctx.client.email, ctx.client.password);
  ctx.cashId = (await pool.query("SELECT id FROM payment_methods WHERE type = 'cash'")).rows[0].id;
  ctx.interacId = (await pool.query("SELECT id FROM payment_methods WHERE type = 'interac'")).rows[0].id;
  ctx.cardId = (await pool.query("SELECT id FROM payment_methods WHERE type = 'card'")).rows[0].id;
});

test.after(async () => {
  await pool.end();
});

test('health check responde con estado de la BD', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.db, 'ok');
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('registro valida contraseña y no devuelve el hash', async () => {
  let res = await request(app).post('/api/auth/register').send({ name: 'X', email: 'bad', password: '123' });
  assert.equal(res.status, 400);
  res = await request(app).post('/api/auth/register').send({ name: 'Nuevo Cliente', email: 'Nuevo@Test.local', password: 'Segura123' });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, 'nuevo@test.local');
  assert.equal(res.body.user.password_hash, undefined);
  res = await request(app).post('/api/auth/register').send({ name: 'Otro', email: 'nuevo@test.local', password: 'Segura123' });
  assert.equal(res.status, 409);
  // Campos extra rechazados (sin asignación masiva de rol)
  res = await request(app).post('/api/auth/register').send({ name: 'Hacker', email: 'h@test.local', password: 'Segura123', role: 'admin' });
  assert.equal(res.status, 400);
});

test('bloqueo tras 5 intentos fallidos', async () => {
  const u = await createUser('client', 'lock@test.local');
  for (let i = 0; i < 5; i++) {
    const r = await request(app).post('/api/auth/login').send({ email: u.email, password: 'incorrecta1' });
    assert.equal(r.status, 401);
  }
  // Bloqueada: ni la contraseña correcta entra, y la respuesta es la misma que con una incorrecta
  const r = await request(app).post('/api/auth/login').send({ email: u.email, password: u.password });
  assert.equal(r.status, 401);
  assert.equal(r.body.code, 'invalid_credentials');
});

test('bloqueo: intentos fallidos SIMULTÁNEOS también suman (contador atómico)', async () => {
  const u = await createUser('client', 'lock2@test.local');
  await Promise.all(Array.from({ length: 6 }, () => request(app).post('/api/auth/login').send({ email: u.email, password: 'incorrecta1' })));
  const row = (await pool.query('SELECT locked_until FROM users WHERE id = $1', [u.id])).rows[0];
  assert.ok(row.locked_until && new Date(row.locked_until) > new Date(), 'la cuenta queda bloqueada');
});

test('cambiar contraseña revoca los tokens anteriores', async () => {
  const u = await createUser('client', 'rev@test.local');
  const oldToken = await login(u.email, u.password);
  const res = await request(app).put('/api/auth/me/password').set(auth(oldToken)).send({ current_password: u.password, new_password: 'NuevaClave456' });
  assert.equal(res.status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(auth(oldToken))).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set(auth(res.body.token))).status, 200);
});

test('el administrador restablece una contraseña olvidada y se revocan sesiones', async () => {
  const u = await createUser('client', 'olvido@test.local');
  const oldToken = await login(u.email, u.password);
  assert.equal((await request(app).post(`/api/users/${u.id}/reset-password`).set(auth(ctx.managerToken))).status, 403);
  const res = await request(app).post(`/api/users/${u.id}/reset-password`).set(auth(ctx.adminToken));
  assert.equal(res.status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(auth(oldToken))).status, 401);
  assert.equal((await request(app).post('/api/auth/login').send({ email: u.email, password: res.body.temporary_password })).status, 200);
});

test('autorización por rol en el backend', async () => {
  assert.equal((await request(app).get('/api/analytics/summary').set(auth(ctx.clientToken))).status, 403);
  assert.equal((await request(app).get('/api/analytics/summary')).status, 401);
  assert.equal((await request(app).post('/api/categories').set(auth(ctx.clientToken)).send({ name: 'X' })).status, 403);
  // El gerente no administra roles
  assert.equal((await request(app).put(`/api/users/${ctx.client.id}`).set(auth(ctx.managerToken)).send({ role: 'admin' })).status, 403);
  assert.equal((await request(app).get('/api/audit').set(auth(ctx.managerToken))).status, 403);
});

test('el personal crea catálogo con variantes, receta y stock', async () => {
  let res = await request(app).post('/api/categories').set(auth(ctx.managerToken))
    .send({ name: 'Cafés', translations: { en: { name: 'Coffee' } } });
  assert.equal(res.status, 201);
  ctx.catId = res.body.category.id;
  // La foto de una categoría se pone y se quita; un cambio que no la menciona la deja como está
  const photo = async (body) => (await request(app).put(`/api/categories/${ctx.catId}`).set(auth(ctx.managerToken)).send(body)).body.category.image_url;
  assert.equal(await photo({ image_url: '/uploads/cafes.webp' }), '/uploads/cafes.webp');
  assert.equal(await photo({ display_order: 1 }), '/uploads/cafes.webp');
  assert.equal(await photo({ image_url: null }), null);
  res = await request(app).post('/api/products').set(auth(ctx.managerToken))
    .send({ category_id: ctx.catId, name: 'Espresso', price_cents: 1200, cost_cents: 300 });
  assert.equal(res.status, 201);
  ctx.espressoId = res.body.product.id;
  res = await request(app).post('/api/products').set(auth(ctx.managerToken)).send({
    category_id: ctx.catId, name: 'Cappuccino', price_cents: 1800,
    variants: [{ name: 'Mediano', price_delta_cents: 0 }, { name: 'Grande', price_delta_cents: 400 }],
  });
  ctx.cappId = res.body.product.id;
  res = await request(app).post('/api/products').set(auth(ctx.managerToken))
    .send({ category_id: ctx.catId, name: 'Brownie', price_cents: 1400, stock: 5 });
  ctx.brownieId = res.body.product.id;

  res = await request(app).post('/api/inventory/items').set(auth(ctx.managerToken)).send({ name: 'Café en grano', unit: 'g', min_quantity: 50 });
  assert.equal(res.status, 201);
  ctx.coffeeItem = res.body.item.id;
  res = await request(app).post('/api/inventory/movements').set(auth(ctx.managerToken))
    .send({ target: 'item', id: ctx.coffeeItem, type: 'entrada', quantity: 1000, unit_cost_cents: 12 });
  assert.equal(res.status, 201);
  res = await request(app).put(`/api/products/${ctx.espressoId}/components`).set(auth(ctx.managerToken))
    .send({ components: [{ inventory_item_id: ctx.coffeeItem, quantity: 18 }] });
  assert.equal(res.status, 200);

  // Vista pública: sin costo interno
  res = await request(app).get(`/api/products/${ctx.espressoId}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.product.cost_cents, undefined);
  assert.equal(res.body.product.purchasable, true);
});

test('el total se calcula en el servidor y se rechazan cantidades inválidas', async () => {
  let res = await request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.espressoId, quantity: -3 }] }));
  assert.equal(res.status, 400);
  res = await request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.espressoId, quantity: 2, price: 1 }] }));
  assert.equal(res.status, 400, 'campos desconocidos como price se rechazan');
  res = await request(app).post('/api/orders').send(orderBody({ total_cents: 1 }));
  assert.equal(res.status, 400);
  res = await request(app).post('/api/orders').send(orderBody());
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.order.total_cents, 2400);
  assert.match(res.body.order.order_number, /^ORD-\d{4}-\d{6}$/);
  assert.ok(res.body.order.public_token);
  ctx.guestOrder = res.body.order;
  // Receta: 2 espressos × 18 g
  const { rows } = await pool.query('SELECT quantity::text AS q FROM inventory_items WHERE id = $1', [ctx.coffeeItem]);
  assert.equal(Number(rows[0].q), 964);
});

test('cotización coincide con el pedido real y no escribe nada', async () => {
  const before = (await pool.query('SELECT COUNT(*)::int AS n FROM orders')).rows[0].n;
  const q = await request(app).post('/api/orders/quote').send({ items: [{ product_id: ctx.espressoId, quantity: 3 }] });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  assert.equal(q.body.quote.total_cents, 3600);
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM orders')).rows[0].n, before);
  const o = await request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.espressoId, quantity: 3 }] }));
  assert.equal(o.body.order.total_cents, q.body.quote.total_cents);
});

test('variantes: obligatoria si existen, precio con diferencia', async () => {
  let res = await request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.cappId, quantity: 1 }] }));
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'variant_required');
  const variants = (await request(app).get(`/api/products/${ctx.cappId}`)).body.product.variants;
  const grande = variants.find((v) => v.name === 'Grande');
  res = await request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.cappId, variant_id: grande.id, quantity: 1 }] }));
  assert.equal(res.status, 201);
  assert.equal(res.body.order.total_cents, 2200);
});

test('métodos de pago inactivos y tarjeta sin proveedor se rechazan', async () => {
  const res = await request(app).post('/api/orders').send(orderBody({ paymentMethodId: ctx.interacId }));
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'payment_method_invalid');
});

test('concurrencia: 12 compras simultáneas de un producto con stock 5', async () => {
  const results = await Promise.all(Array.from({ length: 12 }, () =>
    request(app).post('/api/orders').send(orderBody({ items: [{ product_id: ctx.brownieId, quantity: 1 }] }))));
  const ok = results.filter((r) => r.status === 201).length;
  const rejected = results.filter((r) => r.status === 409).length;
  assert.equal(ok, 5);
  assert.equal(rejected, 7);
  const { rows } = await pool.query('SELECT stock FROM products WHERE id = $1', [ctx.brownieId]);
  assert.equal(rows[0].stock, 0);
  const nums = await pool.query('SELECT COUNT(DISTINCT order_number)::int AS d, COUNT(*)::int AS n FROM orders');
  assert.equal(nums.rows[0].d, nums.rows[0].n, 'números de pedido únicos');
});

test('idempotencia: el mismo Idempotency-Key no duplica el pedido', async () => {
  const key = 'test-idem-key-0000000001';
  const [a, b] = await Promise.all([
    request(app).post('/api/orders').set('Idempotency-Key', key).send(orderBody()),
    request(app).post('/api/orders').set('Idempotency-Key', key).send(orderBody()),
  ]);
  assert.ok([200, 201].includes(a.status) && [200, 201].includes(b.status));
  assert.equal(a.body.order.id, b.body.order.id);
});

test('seguimiento: token da vista completa, teléfono vista reducida, sin datos → 404', async () => {
  const n = ctx.guestOrder.order_number;
  let res = await request(app).get(`/api/orders/track/${n}`);
  assert.equal(res.status, 404);
  res = await request(app).get(`/api/orders/track/${n}?phone4=0000`);
  assert.equal(res.status, 404);
  res = await request(app).get(`/api/orders/track/${n}?phone4=4567`);
  assert.equal(res.status, 200);
  assert.equal(res.body.order.limited, true);
  assert.equal(res.body.order.customer_phone, undefined);
  res = await request(app).get(`/api/orders/track/${n}?token=${ctx.guestOrder.public_token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.order.customer_phone, '+591 71234567');
  // IDOR: sin token ni sesión no se puede leer por id
  assert.equal((await request(app).get(`/api/orders/${ctx.guestOrder.id}`)).status, 403);
  assert.equal((await request(app).get(`/api/orders/${ctx.guestOrder.id}`).set(auth(ctx.clientToken))).status, 403);
});

test('el cliente solo ve sus propios pedidos', async () => {
  const res = await request(app).post('/api/orders').set(auth(ctx.clientToken)).send(orderBody());
  assert.equal(res.status, 201);
  const mine = await request(app).get('/api/orders').set(auth(ctx.clientToken));
  assert.equal(mine.body.orders.length, 1);
  const all = await request(app).get('/api/orders').set(auth(ctx.managerToken));
  assert.ok(all.body.total > 1);
});

test('Interac e-Transfer: firma de archivo, verificación manual y auditoría', async () => {
  // Activarlo requiere el correo donde se reciben las transferencias
  let res = await request(app).put(`/api/payments/methods/${ctx.interacId}`).set(auth(ctx.managerToken)).send({ active: true });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'interac_email_required');
  res = await request(app).put(`/api/payments/methods/${ctx.interacId}`).set(auth(ctx.managerToken)).send({ active: true, config: { interac_email: 'pagos@test.local', interac_autodeposit: true } });
  assert.equal(res.status, 200, JSON.stringify(res.body));

  res = await request(app).post('/api/orders').send(orderBody({ paymentMethodId: ctx.interacId }));
  const order = res.body.order;
  // HTML disfrazado de PNG → rechazado
  res = await request(app).post(`/api/payments/orders/${order.id}/proof`).field('token', order.public_token)
    .attach('proof', Buffer.from('<html><script>alert(1)</script></html>'), { filename: 'x.png', contentType: 'image/png' });
  assert.equal(res.status, 400);
  // Sin token → prohibido
  res = await request(app).post(`/api/payments/orders/${order.id}/proof`).field('reference', 'ABC123');
  assert.equal(res.status, 403);
  res = await request(app).post(`/api/payments/orders/${order.id}/proof`).field('token', order.public_token).field('reference', 'OP-778899')
    .attach('proof', PNG_1PX, 'comprobante.png');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.payment.status, 'en_verificacion');

  const payId = res.body.payment.id;
  // El comprobante no es público
  const stored = await pool.query('SELECT proof_storage_key FROM payments WHERE id = $1', [payId]);
  assert.equal((await request(app).get(`/uploads/public/${stored.rows[0].proof_storage_key}`)).status, 404);
  assert.equal((await request(app).get(`/api/payments/${payId}/proof`).set(auth(ctx.clientToken))).status, 403);
  assert.equal((await request(app).get(`/api/payments/${payId}/proof`).set(auth(ctx.managerToken))).status, 200);

  assert.equal((await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.clientToken)).send({ decision: 'verificado' })).status, 403);
  res = await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.managerToken)).send({ decision: 'verificado' });
  assert.equal(res.status, 200);
  const o = (await request(app).get(`/api/orders/${order.id}`).set(auth(ctx.managerToken))).body.order;
  assert.equal(o.status, 'confirmado');
  assert.equal(o.payment_status, 'pagado');
  assert.equal(o.payments[0].verified_by_name, 'manager test');
  const auditRows = await pool.query("SELECT 1 FROM audit_log WHERE action = 'payment.verificado' AND entity_id = $1", [String(payId)]);
  assert.equal(auditRows.rowCount, 1);
  // No se puede verificar dos veces
  assert.equal((await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.managerToken)).send({ decision: 'verificado' })).status, 409);
  // Reembolso
  res = await request(app).post(`/api/payments/${payId}/refund`).set(auth(ctx.managerToken)).send({ reason: 'Producto agotado' });
  assert.equal(res.status, 200);
});

test('efectivo: importe recibido obligatorio y cálculo del cambio', async () => {
  const order = (await request(app).post('/api/orders').send(orderBody())).body.order;
  const payId = order.payments[0].id;
  let res = await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.managerToken)).send({ decision: 'verificado' });
  assert.equal(res.status, 400);
  res = await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.managerToken)).send({ decision: 'verificado', cash_received_cents: 2000 });
  assert.equal(res.status, 400);
  res = await request(app).put(`/api/payments/${payId}/review`).set(auth(ctx.managerToken)).send({ decision: 'verificado', cash_received_cents: 5000 });
  assert.equal(res.status, 200);
  assert.equal(res.body.payment.change_cents, 2600);
});

test('tarjeta en modo prueba (simulador, nunca datos de tarjeta)', async () => {
  let res = await request(app).put(`/api/payments/methods/${ctx.cardId}`).set(auth(ctx.adminToken)).send({ active: true });
  assert.equal(res.status, 200);
  const order = (await request(app).post('/api/orders').send(orderBody({ paymentMethodId: ctx.cardId }))).body.order;
  res = await request(app).post(`/api/payments/orders/${order.id}/card-test`).send({ outcome: 'approved', token: order.public_token });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, 'test');
  const o = (await request(app).get(`/api/orders/${order.id}?token=${order.public_token}`)).body.order;
  assert.equal(o.payment_status, 'pagado');
  assert.equal(o.payments[0].gateway_mode, 'test');
});

test('transiciones de estado válidas y cancelación que repone inventario', async () => {
  const before = Number((await pool.query('SELECT quantity FROM inventory_items WHERE id = $1', [ctx.coffeeItem])).rows[0].quantity);
  const order = (await request(app).post('/api/orders').send(orderBody())).body.order;
  let res = await request(app).put(`/api/orders/${order.id}/status`).set(auth(ctx.managerToken)).send({ status: 'entregado' });
  assert.equal(res.status, 409);
  res = await request(app).post(`/api/orders/${order.id}/cancel`).send({ token: order.public_token, reason: 'Me equivoqué' });
  assert.equal(res.status, 200);
  assert.equal(res.body.order.status, 'cancelado');
  const after = Number((await pool.query('SELECT quantity FROM inventory_items WHERE id = $1', [ctx.coffeeItem])).rows[0].quantity);
  assert.equal(after, before);
  // No se puede reactivar
  res = await request(app).put(`/api/orders/${order.id}/status`).set(auth(ctx.managerToken)).send({ status: 'confirmado' });
  assert.equal(res.status, 409);
});

test('inventario: ajuste por conteo, merma con motivo y sin negativos', async () => {
  let res = await request(app).post('/api/inventory/movements').set(auth(ctx.managerToken)).send({ target: 'item', id: ctx.coffeeItem, type: 'merma', quantity: 5 });
  assert.equal(res.status, 400);
  res = await request(app).post('/api/inventory/movements').set(auth(ctx.managerToken)).send({ target: 'item', id: ctx.coffeeItem, type: 'merma', quantity: 99999, reason: 'x' });
  assert.equal(res.status, 409);
  res = await request(app).post('/api/inventory/movements').set(auth(ctx.managerToken)).send({ target: 'item', id: ctx.coffeeItem, type: 'ajuste', counted_quantity: 500, reason: 'Conteo físico' });
  assert.equal(res.status, 201);
  assert.equal(Number(res.body.movement.balance_after), 500);
  res = await request(app).get('/api/inventory/movements').set(auth(ctx.managerToken)).query({ item_id: ctx.coffeeItem });
  assert.ok(res.body.total >= 3);
});

test('configuración: claves desconocidas o inválidas se rechazan', async () => {
  let res = await request(app).put('/api/settings').set(auth(ctx.managerToken)).send({ hacked: 'x' });
  assert.equal(res.status, 400);
  res = await request(app).put('/api/settings').set(auth(ctx.managerToken)).send({ logo_url: 'javascript:alert(1)' });
  assert.equal(res.status, 400);
  res = await request(app).put('/api/settings').set(auth(ctx.managerToken)).send({ business_name: 'ORIGEN Café', currency_display_enabled: 'true' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.changed.sort(), ['business_name', 'currency_display_enabled']);
});

test('estilos de la web: el gerente los programa y los clientes solo ven el de hoy', async () => {
  const put = (body) => request(app).put('/api/settings').set(auth(ctx.managerToken)).send(body);
  const list = [{ id: 'a1', name: 'Todos los días', theme: 'ochenta', repeat: 'monthly', from: '01', to: '31' }];
  assert.equal((await request(app).get('/api/settings')).body.theme, 'elegante');
  try {
    let res = await put({ site_theme: 'elegante', site_theme_schedule: JSON.stringify(list) });
    assert.equal(res.status, 200);
    // Los clientes reciben el estilo que toca hoy, no las épocas que el gerente tiene preparadas
    for (const session of [{}, auth(ctx.clientToken)]) {
      res = await request(app).get('/api/settings').set(session);
      assert.equal(res.body.theme, 'ochenta');
      assert.ok(!('site_theme' in res.body.settings) && !('site_theme_schedule' in res.body.settings));
    }
    res = await request(app).get('/api/settings').set(auth(ctx.managerToken));
    assert.equal(res.body.settings.site_theme, 'elegante');
    res = await request(app).get('/api/settings/theme').set(auth(ctx.managerToken));
    assert.equal(res.status, 200);
    assert.deepEqual([res.body.theme, res.body.period, res.body.always, res.body.schedule.length], ['ochenta', 'a1', 'elegante', 1]);
    assert.equal((await request(app).get('/api/settings/theme')).status, 401);
    assert.equal((await request(app).get('/api/settings/theme').set(auth(ctx.clientToken))).status, 403);
    // Lo que no vale se rechaza con el motivo y no cambia nada
    res = await put({ site_theme_schedule: JSON.stringify([{ ...list[0], name: '' }]) });
    assert.equal(res.status, 400);
    assert.match(JSON.stringify(res.body), /Ponle un nombre a la época/);
    assert.equal((await put({ site_theme: 'otro' })).status, 400);
    assert.equal((await request(app).get('/api/settings')).body.theme, 'ochenta');
  } finally {
    await put({ site_theme: 'elegante', site_theme_schedule: '[]' });
  }
});

test('monedas: tasa manual con fuente y pedido que la registra', async () => {
  let res = await request(app).put('/api/currencies/USD').set(auth(ctx.managerToken)).send({ enabled: true });
  assert.equal(res.status, 200);
  res = await request(app).post('/api/currencies/rates').set(auth(ctx.managerToken))
    .send({ quote_code: 'USD', rate: '0.14367816', rate_type: 'manual', source: 'Prueba automatizada' });
  assert.equal(res.status, 201);
  res = await request(app).post('/api/orders').send(orderBody({ displayCurrency: 'USD' }));
  assert.equal(res.status, 201);
  assert.equal(res.body.order.currency_code, 'CAD');
  assert.equal(res.body.order.display_currency, 'USD');
  assert.equal(res.body.order.display_rate, '0.14367816');
  // No se puede cambiar la moneda base con datos existentes
  assert.equal((await request(app).put('/api/currencies/USD/base').set(auth(ctx.adminToken))).status, 400);
});

test('monedas: se cobra en CAD y es la única moneda habilitada al instalar', async () => {
  const { rows } = await pool.query("SELECT code, enabled, is_base, symbol FROM currencies WHERE code IN ('CAD', 'EUR') ORDER BY code");
  assert.deepEqual(rows, [{ code: 'CAD', enabled: true, is_base: true, symbol: 'CA$' }, { code: 'EUR', enabled: false, is_base: false, symbol: '€' }]);
});

test('páginas: borrador, publicación y fallback de idioma', async () => {
  let res = await request(app).put('/api/pages/history/es/draft').set(auth(ctx.managerToken)).send({ title: 'Historia nueva', body: 'Texto' });
  assert.equal(res.status, 200);
  res = await request(app).get('/api/pages/history/es');
  assert.notEqual(res.body.page.title, 'Historia nueva', 'el borrador no se publica solo');
  res = await request(app).post('/api/pages/history/es/publish').set(auth(ctx.managerToken));
  assert.equal(res.status, 200);
  res = await request(app).get('/api/pages/history/es');
  assert.equal(res.body.page.title, 'Historia nueva');
});

test('analítica y reportes PDF/Excel con datos reales', async () => {
  let res = await request(app).get('/api/analytics/summary').set(auth(ctx.managerToken)).query({ period: 'daily' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(res.body.kpis.orders > 0);
  assert.equal(res.body.forecast.available, false);
  res = await request(app).get('/api/reports/sales/pdf').set(auth(ctx.managerToken)).query({ period: 'monthly' }).buffer(true)
    .parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); });
  assert.equal(res.status, 200);
  assert.equal(res.body.subarray(0, 4).toString(), '%PDF');
  for (const type of ['orders', 'products', 'inventory', 'movements', 'comparison', 'margins', 'payment_methods']) {
    res = await request(app).get(`/api/reports/${type}/xlsx`).set(auth(ctx.managerToken)).query({ period: 'annual', locale: 'en' }).buffer(true)
      .parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); });
    assert.equal(res.status, 200, type);
    assert.equal(res.body.subarray(0, 2).toString(), 'PK', type);
  }
  assert.equal((await request(app).get('/api/reports/sales/pdf').set(auth(ctx.clientToken))).status, 403);
});

test('privacidad: exportar y eliminar la cuenta propia', async () => {
  const u = await createUser('client', 'privacy@test.local');
  const token = await login(u.email, u.password);
  await request(app).post('/api/orders').set(auth(token)).send(orderBody());
  let res = await request(app).get('/api/auth/me/export').set(auth(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.orders.length, 1);
  res = await request(app).delete('/api/auth/me').set(auth(token)).send({ password: u.password });
  assert.equal(res.status, 200);
  assert.equal((await request(app).get('/api/auth/me').set(auth(token))).status, 401);
  const { rows } = await pool.query('SELECT customer_phone, customer_email FROM orders WHERE user_id = $1', [u.id]);
  assert.equal(rows[0].customer_phone, '—');
  assert.equal(rows[0].customer_email, null);
});

test('inyección SQL: entradas maliciosas se tratan como texto', async () => {
  const payloads = ["' OR '1'='1", "'; DROP TABLE orders; --", "1; DELETE FROM users", "\\' UNION SELECT password_hash FROM users --", "%' OR 1=1 --"];
  const before = (await pool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n;
  for (const p of payloads) {
    let res = await request(app).get('/api/products').query({ search: p });
    assert.equal(res.status, 200);
    assert.equal(res.body.products.length, 0, `búsqueda "${p}" no debe devolver todo`);
    res = await request(app).get('/api/products').query({ category: p });
    assert.equal(res.status, 200);
    assert.equal(res.body.products.length, 0);
    res = await request(app).post('/api/auth/login').send({ email: `x${p}@a.com`, password: p });
    assert.ok([400, 401].includes(res.status));
    res = await request(app).get(`/api/orders/track/${encodeURIComponent(p)}`);
    assert.equal(res.status, 400);
    res = await request(app).get('/api/orders').set(auth(ctx.managerToken)).query({ search: p });
    assert.equal(res.status, 200);
    assert.equal(res.body.orders.length, 0);
    res = await request(app).get(`/api/products/${encodeURIComponent(p)}`);
    assert.ok([400, 404].includes(res.status));
  }
  // Sort no admite expresiones: solo valores de una lista blanca
  assert.equal((await request(app).get('/api/products').query({ sort: 'price_asc; DROP TABLE products' })).status, 400);
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n, before);
  assert.equal((await pool.query("SELECT to_regclass('public.orders') IS NOT NULL AS ok")).rows[0].ok, true);
});

test('versionado: /api/v1 y el alias /api responden igual, con cabecera de versión', async () => {
  const v1 = await request(app).get('/api/v1/products');
  const alias = await request(app).get('/api/products');
  assert.equal(v1.status, 200);
  assert.equal(v1.headers['api-version'], 'v1');
  assert.deepEqual(v1.body, alias.body);
  const ver = await request(app).get('/api/v1/version');
  assert.equal(ver.body.api, 'v1');
  assert.match(ver.body.version, /^\d+\.\d+\.\d+$/);
  const missing = await request(app).get('/api/v1/no-existe');
  assert.equal(missing.status, 404);
  assert.equal((await request(app).get('/api/v1/health')).body.db, 'ok');
});

test('panel: un periodo en curso no incluye días futuros ni los marca como atípicos', async () => {
  const periods = require('../src/services/periods');
  const today = periods.todayIn('America/Toronto');
  const res = await request(app).get('/api/v1/analytics/summary').set(auth(ctx.managerToken)).query({ period: 'monthly', date: today });
  assert.equal(res.status, 200);
  assert.ok(res.body.series.length > 0);
  assert.ok(res.body.series.every((d) => d.date <= today), 'la serie no debe pasar de hoy');
  assert.ok(res.body.anomalies.every((a) => a.date <= today));
  assert.equal(res.body.series.at(-1).date, today);
});

// Límites por IP con un local lleno: todos los celulares del Wi-Fi salen por la misma IP pública.
// Los límites se activan solo dentro de estas pruebas (TEST_RATE_LIMITS); todas usan la IP de supertest.
async function withRateLimits(fn) {
  process.env.TEST_RATE_LIMITS = '1';
  try { await fn(); } finally { delete process.env.TEST_RATE_LIMITS; }
}

test('límites: 25 clientes del mismo Wi-Fi pueden pedir, pero un mismo cliente no pasa de 10 pedidos', async () => {
  const res = await request(app).post('/api/products').set(auth(ctx.managerToken)).send({ category_id: ctx.catId, name: 'Agua mineral', price_cents: 500 });
  assert.equal(res.status, 201);
  ctx.waterId = res.body.product.id;
  const water = [{ product_id: ctx.waterId, quantity: 1 }];
  await withRateLimits(async () => {
    for (let i = 0; i < 25; i++) {
      const r = await request(app).post('/api/orders').send(orderBody({ customerPhone: `7100${String(i).padStart(4, '0')}`, items: water }));
      assert.equal(r.status, 201, `cliente ${i + 1}: ${JSON.stringify(r.body)}`);
    }
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await request(app).post('/api/orders').send(orderBody({ customerPhone: '79999999', items: water }))).status);
    assert.deepEqual(codes.slice(0, 10), Array(10).fill(201));
    assert.equal(codes[10], 429, 'el pedido 11 del mismo cliente en 10 min se bloquea');
  });
});

test('límites: el seguimiento que consulta cada 20 s no se bloquea; adivinar los 4 dígitos sí', async () => {
  const created = await request(app).post('/api/orders').send(orderBody({ customerPhone: '78888888', items: [{ product_id: ctx.waterId, quantity: 1 }] }));
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const order = created.body.order;
  await withRateLimits(async () => {
    // 70 consultas válidas: más que el límite anterior (60 por IP en 10 min)
    for (let i = 0; i < 70; i++) {
      const r = await request(app).get(`/api/orders/track/${order.order_number}`).query({ token: order.public_token });
      assert.equal(r.status, 200, `consulta ${i + 1}`);
    }
    const wrong = [];
    for (let i = 0; i < 31; i++) wrong.push((await request(app).get(`/api/orders/track/${order.order_number}`).query({ phone4: '0000' })).status);
    assert.ok(wrong.slice(0, 30).every((s) => s === 404), 'los 30 primeros intentos fallidos responden 404');
    assert.equal(wrong[30], 429, 'el intento fallido 31 se bloquea');
  });
});

// ---------- Cola de reportes ----------
const binary = (r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); };

test('cola de reportes: encola, no duplica, el trabajador lo genera una sola vez y se descarga', async () => {
  const jobs = require('../src/services/jobService');
  const body = { type: 'orders', format: 'pdf', params: { period: 'monthly', locale: 'es' } };
  let res = await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send(body);
  assert.equal(res.status, 202, JSON.stringify(res.body));
  const id = res.body.job.id;
  assert.equal(res.body.job.status, 'queued');
  // Doble clic: el mismo pedido mientras sigue en cola devuelve el MISMO trabajo
  res = await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send(body);
  assert.equal(res.status, 200);
  assert.equal(res.body.reused, true);
  assert.equal(res.body.job.id, id);
  // Un cliente no accede; antes de generarse no se puede descargar
  assert.equal((await request(app).get(`/api/v1/reports/jobs/${id}`).set(auth(ctx.clientToken))).status, 403);
  assert.equal((await request(app).get(`/api/v1/reports/jobs/${id}/download`).set(auth(ctx.managerToken))).status, 404);
  // El trabajador lo toma; un segundo trabajador no encuentra nada que tomar
  const job = await jobs.claimNext();
  assert.equal(job.id, id);
  assert.equal(await jobs.claimNext(), null);
  await jobs.run(job);
  res = await request(app).get(`/api/v1/reports/jobs/${id}`).set(auth(ctx.managerToken));
  assert.equal(res.body.job.status, 'done');
  assert.ok(res.body.job.result_size > 0);
  assert.equal(res.body.job.result_key, undefined, 'no expone la clave interna del archivo');
  res = await request(app).get(`/api/v1/reports/jobs/${id}/download`).set(auth(ctx.managerToken)).buffer(true).parse(binary);
  assert.equal(res.status, 200);
  assert.equal(res.body.subarray(0, 4).toString(), '%PDF');
  // El administrador también puede descargarlo
  assert.equal((await request(app).get(`/api/v1/reports/jobs/${id}/download`).set(auth(ctx.adminToken)).buffer(true).parse(binary)).status, 200);
  // Ya terminado, pedirlo otra vez genera uno nuevo
  res = await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send(body);
  assert.equal(res.status, 202);
  assert.notEqual(res.body.job.id, id);
  res = await request(app).get('/api/v1/reports/jobs').set(auth(ctx.managerToken));
  assert.ok(res.body.jobs.length >= 2);
  // Excel también
  const x = await jobs.claimNext();
  await jobs.run(x);
  const xl = await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send({ ...body, format: 'xlsx' });
  await jobs.run(await jobs.claimNext());
  res = await request(app).get(`/api/v1/reports/jobs/${xl.body.job.id}/download`).set(auth(ctx.managerToken)).buffer(true).parse(binary);
  assert.equal(res.body.subarray(0, 2).toString(), 'PK');
});

test('cola de reportes: un trabajo abandonado vuelve a la cola y los archivos vencidos se borran', async () => {
  const jobs = require('../src/services/jobService');
  const res = await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send({ type: 'sales', format: 'pdf', params: { period: 'daily' } });
  const job = await jobs.claimNext();
  assert.equal(job.id, res.body.job.id);
  // El trabajador "se cae" sin terminar: pasados 10 minutos, housekeeping lo devuelve a la cola
  await pool.query(`UPDATE jobs SET started_at = now() - interval '11 minutes' WHERE id = $1`, [job.id]);
  await jobs.housekeeping();
  assert.equal((await pool.query('SELECT status FROM jobs WHERE id = $1', [job.id])).rows[0].status, 'queued');
  await jobs.run(await jobs.claimNext());
  // Pasadas 24 horas se borra el archivo y la fila
  await pool.query(`UPDATE jobs SET finished_at = now() - interval '25 hours' WHERE id = $1`, [job.id]);
  const out = await jobs.housekeeping();
  assert.ok(out.expired >= 1);
  assert.equal((await pool.query('SELECT 1 FROM jobs WHERE id = $1', [job.id])).rowCount, 0);
});

test('auditoría: solo el administrador genera el reporte de auditoría (directo y en cola)', async () => {
  assert.equal((await request(app).get('/api/v1/reports/audit/pdf').set(auth(ctx.managerToken))).status, 403);
  assert.equal((await request(app).post('/api/v1/reports/jobs').set(auth(ctx.managerToken)).send({ type: 'audit', format: 'pdf' })).status, 403);
  assert.equal((await request(app).post('/api/v1/reports/jobs').set(auth(ctx.adminToken)).send({ type: 'audit', format: 'pdf' })).status, 202);
});

test('demostración: apagada por defecto; encendida, el gerente demo mira todo y no puede cambiar nada', async () => {
  const env = require('../src/config/env');
  let res = await request(app).get('/api/v1/auth/demo');
  assert.equal(res.body.enabled, false);
  assert.equal((await request(app).post('/api/v1/auth/demo')).status, 404);
  env.DEMO_MODE = true;
  try {
    // Sin la marca de instalación de demostración, ni con DEMO_MODE se entra (protege una base real)
    assert.equal((await request(app).post('/api/v1/auth/demo')).status, 403);
    await pool.query("INSERT INTO settings (key, value) VALUES ('demo_instance', 'true') ON CONFLICT (key) DO UPDATE SET value = 'true'");
    res = await request(app).post('/api/v1/auth/demo');
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'manager', 'nunca administrador');
    assert.equal(res.body.user.demo, true);
    const demo = res.body.token;
    // Mira: panel, pedidos, inventario, clientes
    for (const path of ['/api/v1/analytics/summary', '/api/v1/orders', '/api/v1/inventory/items', '/api/v1/auth/me']) {
      assert.equal((await request(app).get(path).set(auth(demo))).status, 200, path);
    }
    assert.equal((await request(app).get('/api/v1/auth/me').set(auth(demo))).body.user.demo, true);
    // No cambia nada: productos, configuración, inventario, pedidos, perfil, cerrar sesiones de todos
    const writes = [
      ['post', '/api/v1/products', { category_id: ctx.catId, name: 'Hackeo', price_cents: 1 }],
      ['put', '/api/v1/settings', { business_name: 'Hackeado' }],
      ['post', '/api/v1/inventory/movements', { target: 'item', id: ctx.coffeeItem, type: 'merma', quantity: 1, reason: 'x' }],
      ['post', '/api/v1/orders', orderBody({ customerPhone: '76666666', items: [{ product_id: ctx.waterId, quantity: 1 }] })],
      ['put', '/api/v1/auth/me', { name: 'Otro' }],
      ['post', '/api/v1/auth/logout-all', {}],
    ];
    for (const [method, path, body] of writes) {
      res = await request(app)[method](path).set(auth(demo)).send(body);
      assert.equal(res.status, 403, `${method} ${path}`);
      assert.equal(res.body.code, 'demo_read_only');
    }
    // Pedir un reporte sí (no cambia datos del negocio)
    assert.equal((await request(app).post('/api/v1/reports/jobs').set(auth(demo)).send({ type: 'sales', format: 'pdf' })).status, 202);
    // Ve la lista de clientes como cualquier gerente, pero nunca la auditoría (solo administrador)
    assert.equal((await request(app).get('/api/v1/audit').set(auth(demo))).status, 403);
  } finally {
    env.DEMO_MODE = false;
  }
  // Apagada la demostración, el token deja de valer
  res = await request(app).post('/api/v1/auth/demo');
  assert.equal(res.status, 404);
});

test('listados: Desde = Hasta = hoy muestra los pedidos de hoy (día del negocio, "hasta" inclusivo)', async () => {
  const periods = require('../src/services/periods');
  const today = periods.todayIn('America/Toronto');
  const res = await request(app).get('/api/v1/orders').set(auth(ctx.managerToken)).query({ from: today, to: today });
  assert.equal(res.status, 200);
  assert.ok(res.body.total > 0, 'los pedidos creados hoy aparecen');
  // Una fecha que no existe es un 400 claro, no un error interno
  assert.equal((await request(app).get('/api/v1/orders').set(auth(ctx.managerToken)).query({ from: '2026-02-31' })).status, 400);
});

test('pedidos en línea: el gerente los pausa y puede limitarlos al horario de atención', async () => {
  const put = (body) => request(app).put('/api/settings').set(auth(ctx.managerToken)).send(body);
  const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const original = (await request(app).get('/api/settings')).body.settings.opening_hours;
  try {
    assert.equal((await put({ orders_enabled: 'false', orders_paused_message_es: 'Volvemos el lunes.' })).status, 200);
    let res = await request(app).post('/api/orders').send(orderBody({ customerPhone: '75550001' }));
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'orders_paused');
    assert.match(res.body.error, /Volvemos el lunes/);
    // La configuración pública lo informa para que la web muestre el aviso antes de pagar
    assert.equal((await request(app).get('/api/settings')).body.settings.orders_enabled, 'false');

    // Reanudar, pero solo dentro del horario: con el local cerrado toda la semana no se puede pedir
    const never = JSON.stringify(Object.fromEntries(DAYS.map((d) => [d, []])));
    await put({ orders_enabled: 'true', orders_within_hours: 'true', opening_hours: never });
    res = await request(app).post('/api/orders').send(orderBody({ customerPhone: '75550002' }));
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'orders_closed');

    const always = JSON.stringify(Object.fromEntries(DAYS.map((d) => [d, [['00:00', '23:59']]])));
    await put({ opening_hours: always });
    res = await request(app).post('/api/orders').send(orderBody({ customerPhone: '75550003' }));
    assert.equal(res.status, 201, JSON.stringify(res.body));
  } finally {
    await put({ orders_enabled: 'true', orders_within_hours: 'false', opening_hours: original, orders_paused_message_es: '' });
  }
});
