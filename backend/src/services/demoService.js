// Historial SIMULADO (pedidos con observación "DEMO"): corre sus fechas para que el más reciente quede en el día de
// ayer y el panel siempre muestre ventas del mes en curso. No toca pedidos reales.
const { withTransaction } = require('../config/db');

const refreshHistory = () => withTransaction(async (client) => {
  const tz = (await client.query("SELECT value FROM settings WHERE key = 'timezone'")).rows[0]?.value || 'America/Toronto';
  const { rows: [r] } = await client.query(
    `SELECT COUNT(*)::int AS n,
            ((now() AT TIME ZONE $1)::date - 1) - MAX((created_at AT TIME ZONE $1)::date) AS days
       FROM orders WHERE observations = 'DEMO'`, [tz]);
  if (!r.n || r.days <= 0) return { orders: r.n, days: 0 };
  const shift = `${r.days} days`;
  const demo = "SELECT id FROM orders WHERE observations = 'DEMO'";
  await client.query(`UPDATE stock_movements SET created_at = created_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
  await client.query(`UPDATE order_status_history SET created_at = created_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
  await client.query(`UPDATE payments SET created_at = created_at + $1::interval, updated_at = updated_at + $1::interval,
                             verified_at = verified_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
  await client.query(`UPDATE orders SET created_at = created_at + $1::interval, updated_at = updated_at + $1::interval
                       WHERE observations = 'DEMO'`, [shift]);
  return { orders: r.n, days: r.days };
});

module.exports = { refreshHistory };
