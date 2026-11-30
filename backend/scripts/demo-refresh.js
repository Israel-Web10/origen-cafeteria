#!/usr/bin/env node
// Pone al día el historial SIMULADO (pedidos con observación "DEMO") para que el panel
// muestre datos en el mes en curso: corre todas sus fechas hacia adelante para que el
// pedido demo más reciente quede en el día de ayer. Solo para desarrollo y demostraciones.
//
//   npm run demo:refresh
//
// No toca pedidos reales (sin la marca "DEMO") y se niega a ejecutarse en producción (salvo la vista previa, DEMO_MODE=true).
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'x'.repeat(32);
const { pool } = require('../src/config/db');

async function main() {
  // En producción solo para la vista previa pública (DEMO_MODE=true), nunca sobre el negocio real
  if (process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'true') throw new Error('No se ejecuta en producción.');
  const client = await pool.connect();
  try {
    const tz = (await client.query("SELECT value FROM settings WHERE key = 'timezone'")).rows[0]?.value || 'America/La_Paz';
    const { rows: [r] } = await client.query(
      `SELECT COUNT(*)::int AS n,
              ((now() AT TIME ZONE $1)::date - 1) - MAX((created_at AT TIME ZONE $1)::date) AS days
         FROM orders WHERE observations = 'DEMO'`, [tz]);
    if (!r.n) { console.log('No hay historial de demostración (npm run seed:dev -- --with-history).'); return; }
    if (r.days <= 0) { console.log(`El historial demo ya está al día (${r.n} pedidos).`); return; }
    await client.query('BEGIN');
    const shift = `${r.days} days`;
    const demo = "SELECT id FROM orders WHERE observations = 'DEMO'";
    await client.query(`UPDATE stock_movements SET created_at = created_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
    await client.query(`UPDATE order_status_history SET created_at = created_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
    await client.query(`UPDATE payments SET created_at = created_at + $1::interval, updated_at = updated_at + $1::interval,
                               verified_at = verified_at + $1::interval WHERE order_id IN (${demo})`, [shift]);
    await client.query(`UPDATE orders SET created_at = created_at + $1::interval, updated_at = updated_at + $1::interval
                         WHERE observations = 'DEMO'`, [shift]);
    await client.query('COMMIT');
    console.log(`Historial demo actualizado: ${r.n} pedidos movidos ${r.days} día(s) hacia adelante (hasta ayer).`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => { console.error('[demo-refresh]', err.message); process.exit(1); });
