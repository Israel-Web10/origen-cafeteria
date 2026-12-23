// Cobro con tarjeta en línea mediante Stripe Checkout (página de pago alojada por Stripe).
//
//  1. La web pide una sesión de pago y envía a la persona a checkout.stripe.com.
//  2. Allí escribe su tarjeta (también Apple Pay, Google Pay y los medios que se activen en la cuenta de Stripe).
//     El número de la tarjeta nunca pasa por este servidor ni se guarda.
//  3. Stripe avisa a POST /api/v1/webhooks/stripe con un mensaje FIRMADO; solo ese aviso marca el pago como cobrado.
//     Volver a la web con "pago=ok" en la dirección no confirma nada: cualquiera podría escribirlo.
const Stripe = require('stripe');
const env = require('../config/env');
const { HttpError, conflict } = require('../utils/errors');
const logger = require('../utils/logger');

let client = null;
const api = () => (client ??= new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2, timeout: 15_000 }));
const mode = () => (/_live_/.test(env.STRIPE_SECRET_KEY || '') ? 'live' : 'test');

const LOCALES = { es: 'es', en: 'en', fr: 'fr-CA' };
const LABEL = { es: 'Pedido', en: 'Order', fr: 'Commande' };

async function call(fn) {
  try {
    return await fn(api());
  } catch (err) {
    // El detalle técnico va al registro; la persona solo ve que lo intente de nuevo
    logger.error('stripe.failed', { type: err.type, code: err.code, message: err.message });
    throw new HttpError(502, 'gateway_error', 'La pasarela de pago no respondió. Intenta de nuevo en unos minutos.');
  }
}

async function createCheckout({ order, payment, token }) {
  const back = new URL(`/pedido/${encodeURIComponent(order.order_number)}`, env.corsOrigins[0]);
  if (token) back.searchParams.set('token', token);
  const link = (result) => { const u = new URL(back); u.searchParams.set('pago', result); return u.toString(); };
  return call((s) => s.checkout.sessions.create({
    mode: 'payment',
    locale: LOCALES[order.locale] || 'auto',
    client_reference_id: order.order_number,
    ...(order.customer_email ? { customer_email: order.customer_email } : {}),
    // Una sola línea con el total que calculó el servidor (descuentos, envío e impuestos incluidos)
    line_items: [{
      quantity: 1,
      price_data: {
        currency: payment.currency_code.toLowerCase(),
        unit_amount: payment.amount_cents,
        product_data: { name: `${LABEL[order.locale] || LABEL.en} ${order.order_number}` },
      },
    }],
    metadata: { payment_id: String(payment.id), order_number: order.order_number },
    payment_intent_data: { metadata: { payment_id: String(payment.id), order_number: order.order_number } },
    success_url: link('ok'),
    cancel_url: link('cancelado'),
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // el mínimo de Stripe es 30 minutos
  }));
}

async function refund(payment) {
  if (!String(payment.gateway_reference).startsWith('pi_')) throw conflict('not_refundable', 'Este pago no tiene un cobro de Stripe para devolver.');
  return call((s) => s.refunds.create({ payment_intent: payment.gateway_reference }, { idempotencyKey: `refund-payment-${payment.id}` }));
}

/** Comprueba la firma del aviso con el cuerpo EXACTO recibido. Lanza 400 si no es de Stripe. */
function verifyEvent(rawBody, signature) {
  try {
    return api().webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, 'invalid_signature', 'Firma inválida.');
  }
}

module.exports = { createCheckout, refund, verifyEvent, mode };
