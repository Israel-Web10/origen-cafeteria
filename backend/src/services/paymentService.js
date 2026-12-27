// Pagos. Reglas clave:
//  - Interac e-Transfer, datáfono, efectivo y QR los verifica una persona autorizada
//    (gerente/admin) y queda registrado quién y cuándo.
//  - Subir un comprobante solo pasa el pago a "en_verificacion".
//  - Tarjeta en línea: la confirma Stripe con un aviso firmado (services/stripeService.js).
//    CARD_PROVIDER=test es un simulador prohibido en producción (ver config/env.js).
//  - No se guardan números de tarjeta, CVV ni PIN en ningún caso.
const { query, one, withTransaction } = require('../config/db');
const env = require('../config/env');
const { badRequest, notFound, conflict } = require('../utils/errors');
const storage = require('./storageService');
const audit = require('./auditService');
const { localDayRange } = require('./dayRange');
const { cashAmount } = require('./taxService');
const stripe = require('./stripeService');

// Métodos en los que la persona transfiere por su cuenta y avisa con una referencia o un comprobante
const PROOF_TYPES = ['qr', 'interac'];

async function latestPayment(client, orderId) {
  return one('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1 FOR UPDATE', [orderId], client);
}

/** El cliente informa su transferencia (Interac e-Transfer o QR): referencia y/o comprobante (imagen privada). */
async function submitProof(orderId, { file, reference }, { userId, ip }) {
  if (!file && !reference) throw badRequest('proof_required', 'Adjunta el comprobante o indica la referencia de la operación.');
  const saved = file ? await storage.saveImage(file, 'private') : null;
  let replacedKey = null;
  try {
    const result = await withTransaction(async (client) => {
      const order = await one('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId], client);
      if (!order) throw notFound('order_not_found', 'Pedido no encontrado.');
      if (order.status === 'cancelado') throw conflict('order_cancelled', 'El pedido está cancelado.');
      let payment = await latestPayment(client, orderId);
      if (!payment || !PROOF_TYPES.includes(payment.method_type)) throw badRequest('not_transfer', 'Este pedido no se paga con transferencia.');
      if (payment.status === 'verificado') throw conflict('already_paid', 'Este pago ya fue verificado.');
      // Un pago reembolsado no se reabre con otro comprobante (se contaría dos veces)
      if (!['pendiente', 'en_verificacion', 'rechazado'].includes(payment.status)) throw conflict('payment_closed', `El pago ya está "${payment.status}".`);
      if (payment.status === 'rechazado') {
        // Reintento tras rechazo: nuevo registro, el anterior queda como historial.
        payment = await one(
          `INSERT INTO payments (order_id, payment_method_id, method_type, amount_cents, currency_code, status)
           VALUES ($1,$2,$5,$3,$4,'pendiente') RETURNING *`,
          [orderId, payment.payment_method_id, order.total_cents, order.currency_code, payment.method_type],
          client
        );
      }
      if (payment.proof_storage_key && saved) replacedKey = payment.proof_storage_key; // se borra tras confirmar
      const updated = await one(
        `UPDATE payments SET status = 'en_verificacion', reference = COALESCE($2, reference),
                proof_storage_key = COALESCE($3, proof_storage_key)
          WHERE id = $1 RETURNING id, status, reference, (proof_storage_key IS NOT NULL) AS has_proof`,
        [payment.id, reference ?? null, saved?.key ?? null],
        client
      );
      await client.query(`UPDATE orders SET payment_status = 'en_verificacion' WHERE id = $1`, [orderId]);
      await audit.record({ userId, req: { ip }, action: 'payment.proof_submitted', entity: 'payment', entityId: payment.id, after: { reference } }, client);
      return updated;
    });
    if (replacedKey) await storage.remove('private', replacedKey).catch(() => {});
    return result;
  } catch (e) {
    if (saved) await storage.remove('private', saved.key);
    throw e;
  }
}

/** Bloquea SIEMPRE primero el pedido y después el pago (el mismo orden que cancelar o subir un comprobante). */
async function lockPaymentAndOrder(client, paymentId) {
  const ref = await one('SELECT order_id FROM payments WHERE id = $1', [paymentId], client);
  if (!ref) throw notFound('payment_not_found', 'Pago no encontrado.');
  const order = await one('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [ref.order_id], client);
  const payment = await one('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId], client);
  return { order, payment };
}

/**
 * Verificación manual por personal autorizado.
 * decision: 'verificado' | 'rechazado'
 * Para efectivo: cash_received_cents obligatorio (>= importe); se calcula el cambio.
 */
async function review(paymentId, { decision, reason, cash_received_cents }, req) {
  return withTransaction(async (client) => {
    const { order, payment } = await lockPaymentAndOrder(client, paymentId);
    if (!['pendiente', 'en_verificacion'].includes(payment.status)) {
      throw conflict('payment_closed', `El pago ya está "${payment.status}".`);
    }
    if (payment.method_type === 'card' && payment.status !== 'en_verificacion') throw badRequest('card_manual', 'Los pagos con tarjeta los confirma la pasarela, no el personal.');
    if (order.status === 'cancelado' && decision === 'verificado') throw conflict('order_cancelled', 'El pedido está cancelado.');

    let change = null;
    if (decision === 'verificado' && payment.method_type === 'cash') {
      if (cash_received_cents == null) throw badRequest('cash_required', 'Registra el importe recibido en efectivo.');
      const due = cashAmount(payment.amount_cents, payment.currency_code); // en efectivo se redondea a 5 centavos
      if (cash_received_cents < due) throw badRequest('cash_insufficient', 'El importe recibido es menor al total.');
      change = cash_received_cents - due;
    }
    if (decision === 'rechazado' && !reason) throw badRequest('reason_required', 'Indica el motivo del rechazo.');

    const after = await one(
      `UPDATE payments SET status = $2, verified_by = $3, verified_at = now(), rejection_reason = $4,
              cash_received_cents = $5, change_cents = $6
        WHERE id = $1 RETURNING *`,
      [paymentId, decision, req.user.id, decision === 'rechazado' ? reason : null,
        decision === 'verificado' && payment.method_type === 'cash' ? cash_received_cents : null, change],
      client
    );
    await client.query('UPDATE orders SET payment_status = $2 WHERE id = $1', [order.id, decision === 'verificado' ? 'pagado' : 'rechazado']);
    // Un pago verificado confirma automáticamente un pedido pendiente.
    if (decision === 'verificado' && order.status === 'pendiente') {
      await client.query(`UPDATE orders SET status = 'confirmado' WHERE id = $1`, [order.id]);
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, note) VALUES ($1,'pendiente','confirmado',$2,'Pago verificado')`,
        [order.id, req.user.id]
      );
    }
    await audit.record({ req, action: `payment.${decision}`, entity: 'payment', entityId: paymentId,
      before: { status: payment.status }, after: { status: decision, reason, cash_received_cents, change_cents: change } }, client);
    delete after.proof_storage_key;
    return after;
  });
}

/**
 * Reembolso. Con Stripe el dinero vuelve a la tarjeta desde aquí; en los demás métodos se registra una
 * devolución ya hecha por fuera (transferencia/efectivo). La fila queda bloqueada mientras Stripe responde y la
 * clave de idempotencia es el pago: dos clics nunca devuelven el dinero dos veces.
 */
async function refund(paymentId, { reason }, req) {
  return withTransaction(async (client) => {
    const { payment } = await lockPaymentAndOrder(client, paymentId);
    if (payment.status !== 'verificado') throw conflict('not_refundable', 'Solo se puede reembolsar un pago verificado.');
    if (payment.gateway === 'stripe') await stripe.refund(payment);
    await client.query(`UPDATE payments SET status = 'reembolsado', rejection_reason = $2 WHERE id = $1`, [paymentId, reason]);
    await client.query(`UPDATE orders SET payment_status = 'reembolsado' WHERE id = $1`, [payment.order_id]);
    await audit.record({ req, action: 'payment.refund', entity: 'payment', entityId: paymentId, before: { status: 'verificado' }, after: { status: 'reembolsado', reason } }, client);
    return { id: paymentId, status: 'reembolsado' };
  });
}

/**
 * Proveedor de tarjeta de PRUEBAS. Simula la notificación de una pasarela.
 * Nunca recibe datos de tarjeta: solo un resultado simulado.
 */
async function testCardOutcome(orderId, outcome, { userId, ip }) {
  if (env.CARD_PROVIDER !== 'test') throw badRequest('card_unavailable', 'El modo de pruebas de tarjeta no está activo.');
  return withTransaction(async (client) => {
    await one('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [orderId], client); // pedido primero
    const payment = await latestPayment(client, orderId);
    if (!payment || payment.method_type !== 'card') throw badRequest('not_card', 'Este pedido no se paga con tarjeta.');
    if (payment.status !== 'pendiente') throw conflict('payment_closed', 'El pago ya fue procesado.');
    const approved = outcome === 'approved';
    await client.query(
      `UPDATE payments SET status = $2, gateway_reference = $3, verified_at = now(), rejection_reason = $4 WHERE id = $1`,
      [payment.id, approved ? 'verificado' : 'rechazado', `TEST-${Date.now()}`, approved ? null : 'Rechazado (simulación)']
    );
    await client.query('UPDATE orders SET payment_status = $2 WHERE id = $1', [orderId, approved ? 'pagado' : 'rechazado']);
    if (approved) {
      const moved = await one(`UPDATE orders SET status = 'confirmado' WHERE id = $1 AND status = 'pendiente' RETURNING id`, [orderId], client);
      if (moved) {
        await client.query(
          `INSERT INTO order_status_history (order_id, from_status, to_status, note) VALUES ($1,'pendiente','confirmado','Pago con tarjeta (MODO PRUEBA)')`,
          [orderId]
        );
      }
    }
    await audit.record({ userId, req: { ip }, action: 'payment.card_test', entity: 'payment', entityId: payment.id, after: { outcome, mode: 'test' } }, client);
    return { status: approved ? 'verificado' : 'rechazado', mode: 'test' };
  });
}

/** Abre la página de pago de Stripe para un pedido pendiente. Devuelve { url }. */
async function startCardPayment(orderId, { token, userId, ip }) {
  if (env.CARD_PROVIDER !== 'stripe') throw badRequest('card_unavailable', 'El pago con tarjeta en línea no está habilitado.');
  const { order, payment } = await withTransaction(async (client) => {
    const ord = await one('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId], client);
    if (!ord) throw notFound('order_not_found', 'Pedido no encontrado.');
    if (ord.status === 'cancelado') throw conflict('order_cancelled', 'El pedido está cancelado.');
    let pay = await latestPayment(client, orderId);
    if (!pay || pay.method_type !== 'card') throw badRequest('not_card', 'Este pedido no se paga con tarjeta.');
    if (!['pendiente', 'rechazado'].includes(pay.status)) throw conflict('payment_closed', 'El pago ya fue procesado.');
    if (pay.status === 'rechazado') {
      pay = await one(
        `INSERT INTO payments (order_id, payment_method_id, method_type, amount_cents, currency_code, status, gateway, gateway_mode)
         VALUES ($1,$2,'card',$3,$4,'pendiente','stripe',$5) RETURNING *`,
        [orderId, pay.payment_method_id, ord.total_cents, ord.currency_code, stripe.mode()], client);
      await client.query(`UPDATE orders SET payment_status = 'pendiente' WHERE id = $1`, [orderId]);
    }
    return { order: ord, payment: pay };
  });
  const session = await stripe.createCheckout({ order, payment, token });
  await query(`UPDATE payments SET gateway = 'stripe', gateway_mode = $2, gateway_reference = $3 WHERE id = $1 AND status = 'pendiente'`,
    [payment.id, stripe.mode(), session.id]);
  await audit.record({ userId, req: { ip }, action: 'payment.card_started', entity: 'payment', entityId: payment.id });
  return { url: session.url };
}

/**
 * Aviso de Stripe ya verificado con su firma. Se procesa una sola vez (gateway_events) y nunca se confía en el
 * importe: si no coincide con el del pedido, el pago queda en verificación para que lo mire una persona.
 */
async function handleGatewayEvent(event) {
  const session = event.data.object;
  const outcome = {
    'checkout.session.completed': session.payment_status === 'paid' ? 'paid' : null,
    'checkout.session.async_payment_succeeded': 'paid',
    'checkout.session.async_payment_failed': 'failed',
  }[event.type];
  return withTransaction(async (client) => {
    const fresh = await client.query('INSERT INTO gateway_events (id, type) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [event.id, event.type]);
    if (!fresh.rowCount || !outcome) return { handled: false };
    const paymentId = Number(session.metadata?.payment_id);
    if (!Number.isInteger(paymentId)) return { handled: false };
    const { order, payment } = await lockPaymentAndOrder(client, paymentId);
    if (payment.gateway !== 'stripe' || payment.status === 'verificado' || payment.status === 'reembolsado') return { handled: false };
    const amountOk = session.amount_total === payment.amount_cents && String(session.currency).toUpperCase() === payment.currency_code;
    const reference = session.payment_intent || session.id;

    if (outcome === 'failed') {
      await client.query(`UPDATE payments SET status = 'rechazado', rejection_reason = 'La tarjeta fue rechazada', gateway_reference = $2 WHERE id = $1`, [paymentId, reference]);
      await client.query(`UPDATE orders SET payment_status = 'rechazado' WHERE id = $1`, [order.id]);
    } else if (!amountOk || order.status === 'cancelado') {
      // Llegó dinero que no corresponde tal cual: lo resuelve una persona (devolver o aceptar)
      await client.query(`UPDATE payments SET status = 'en_verificacion', gateway_reference = $2, reference = $3 WHERE id = $1`,
        [paymentId, reference, amountOk ? 'Pagado después de cancelar' : `Importe distinto: ${session.amount_total}`]);
      await client.query(`UPDATE orders SET payment_status = 'en_verificacion' WHERE id = $1`, [order.id]);
    } else {
      await client.query(`UPDATE payments SET status = 'verificado', verified_at = now(), gateway_reference = $2, rejection_reason = NULL WHERE id = $1`, [paymentId, reference]);
      await client.query(`UPDATE orders SET payment_status = 'pagado', status = CASE WHEN status = 'pendiente' THEN 'confirmado' ELSE status END WHERE id = $1`, [order.id]);
      if (order.status === 'pendiente') {
        await client.query(
          `INSERT INTO order_status_history (order_id, from_status, to_status, note) VALUES ($1,'pendiente','confirmado','Pago con tarjeta confirmado')`, [order.id]);
      }
    }
    await audit.record({ action: `payment.card_${outcome}`, entity: 'payment', entityId: paymentId, after: { event: event.id, amount_ok: amountOk } }, client);
    const review = outcome === 'paid' && (!amountOk || order.status === 'cancelado');
    return { handled: true, orderId: order.id, outcome: review ? 'review' : outcome };
  });
}

async function list({ status, method, from: fromDay, to: toDay, limit = 50, offset = 0 }) {
  const { from, to } = await localDayRange(fromDay, toDay);
  const rows = await query(
    `SELECT p.id, p.order_id, p.method_type, p.amount_cents, p.currency_code, p.status, p.reference,
            (p.proof_storage_key IS NOT NULL) AS has_proof, p.cash_received_cents, p.change_cents, p.gateway_mode,
            p.rejection_reason, p.verified_at, p.created_at, u.name AS verified_by_name,
            o.order_number, o.customer_name, o.status AS order_status, pm.name AS payment_method_name,
            COUNT(*) OVER()::int AS total_count
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       JOIN payment_methods pm ON pm.id = p.payment_method_id
       LEFT JOIN users u ON u.id = p.verified_by
      WHERE ($1::text IS NULL OR p.status = $1)
        AND ($2::text IS NULL OR p.method_type = $2)
        AND ($3::timestamptz IS NULL OR p.created_at >= $3)
        AND ($4::timestamptz IS NULL OR p.created_at < $4)
      ORDER BY CASE p.status WHEN 'en_verificacion' THEN 0 WHEN 'pendiente' THEN 1 ELSE 2 END, p.created_at DESC
      LIMIT $5 OFFSET $6`,
    [status ?? null, method ?? null, from ?? null, to ?? null, limit, offset]
  );
  return { payments: rows.map(({ total_count: _total, ...r }) => r), total: rows[0]?.total_count ?? 0 };
}

async function readProof(paymentId) {
  const row = await one('SELECT proof_storage_key FROM payments WHERE id = $1', [paymentId]);
  if (!row || !row.proof_storage_key) throw notFound('proof_not_found', 'Este pago no tiene comprobante.');
  const file = await storage.read('private', row.proof_storage_key);
  if (!file) throw notFound('proof_not_found', 'Comprobante no disponible.');
  return file;
}

// ---------- Métodos de pago ----------

// Solo campos públicos permitidos en config (nunca credenciales).
const CONFIG_KEYS = ['instructions', 'instructions_en', 'instructions_fr', 'qr_image', 'account_holder', 'bank', 'cash_on_pickup', 'cash_on_delivery', 'interac_email', 'interac_autodeposit'];

function cleanConfig(config = {}) {
  const out = {};
  for (const k of CONFIG_KEYS) if (config[k] !== undefined) out[k] = config[k];
  return out;
}

async function listMethods({ includeInactive = false } = {}) {
  const rows = await query('SELECT * FROM payment_methods WHERE $1 OR active ORDER BY display_order, id', [includeInactive]);
  return rows.map((m) => ({ ...m, unavailable_reason: m.type === 'card' && env.CARD_PROVIDER === 'none' ? 'no_provider' : null, test_mode: m.type === 'card' && env.CARD_PROVIDER === 'test' }));
}

async function saveMethod(id, data, req) {
  return withTransaction(async (client) => {
    const before = id ? await one('SELECT * FROM payment_methods WHERE id = $1', [id], client) : null;
    if (id && !before) throw notFound('method_not_found', 'Método de pago no encontrado.');
    const type = before?.type ?? data.type;
    const active = data.active ?? before?.active ?? false;
    if (active && type === 'card' && env.CARD_PROVIDER === 'none') {
      throw badRequest('card_unavailable', 'No hay un proveedor de tarjeta configurado; no se puede activar este método.');
    }
    const config = data.config !== undefined ? cleanConfig({ ...(before?.config || {}), ...data.config }) : before?.config ?? {};
    if (active && type === 'interac' && !config.interac_email) {
      throw badRequest('interac_email_required', 'Escribe el correo que recibe las transferencias Interac antes de activar este método.');
    }
    if (active && type === 'qr' && !config.qr_image) {
      throw badRequest('qr_image_required', 'Sube la imagen del QR oficial antes de activar este método.');
    }
    const after = id
      ? await one(
          `UPDATE payment_methods SET name = COALESCE($2, name), active = $3, config = $4, display_order = COALESCE($5, display_order),
                  translations = COALESCE($6, translations) WHERE id = $1 RETURNING *`,
          [id, data.name ?? null, active, JSON.stringify(config), data.display_order ?? null, data.translations ? JSON.stringify(data.translations) : null], client)
      : await one(
          `INSERT INTO payment_methods (type, name, active, config, display_order, translations) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
          [type, data.name, active, JSON.stringify(config), data.display_order ?? 0, JSON.stringify(data.translations ?? {})], client);
    await audit.record({ req, action: id ? 'payment_method.update' : 'payment_method.create', entity: 'payment_method', entityId: after.id, before, after }, client);
    return after;
  });
}

module.exports = { submitProof, startCardPayment, handleGatewayEvent, review, refund, testCardOutcome, list, readProof, listMethods, saveMethod };
