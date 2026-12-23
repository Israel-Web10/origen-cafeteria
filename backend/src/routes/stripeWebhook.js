// POST /api/v1/webhooks/stripe — recibe el cuerpo sin interpretar (ver app.js) y solo acepta avisos firmados.
const h = require('../utils/asyncHandler');
const stripe = require('../services/stripeService');
const payments = require('../services/paymentService');
const push = require('../services/pushService');

module.exports = h(async (req, res) => {
  const event = stripe.verifyEvent(req.body, req.get('stripe-signature'));
  const result = await payments.handleGatewayEvent(event);
  if (result.outcome === 'paid') {
    await push.notifyStaff({ title: 'Pago con tarjeta recibido', body: 'El pedido quedó confirmado.', url: `/admin/pedidos/${result.orderId}`, tag: `pedido-${result.orderId}` });
  }
  if (result.outcome === 'review') {
    await push.notifyStaff({ title: 'Pago con tarjeta por revisar', body: 'Llegó un pago que no coincide con el pedido o el pedido estaba cancelado.', url: '/admin/pagos', tag: `pago-revisar-${result.orderId}` });
  }
  res.json({ received: true });
});
