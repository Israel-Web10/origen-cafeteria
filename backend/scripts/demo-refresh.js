#!/usr/bin/env node
// Pone al día el historial SIMULADO del panel (ver src/services/demoService.js).
//
//   npm run demo:refresh
//
// No toca pedidos reales (sin la marca "DEMO") y se niega a ejecutarse en producción (salvo la vista previa, DEMO_MODE=true).
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'x'.repeat(32);
const { pool } = require('../src/config/db');
const { refreshHistory } = require('../src/services/demoService');

async function main() {
  // En producción solo para la vista previa pública (DEMO_MODE=true), nunca sobre el negocio real
  if (process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'true') throw new Error('No se ejecuta en producción.');
  const { orders, days } = await refreshHistory();
  if (!orders) console.log('No hay historial de demostración (npm run seed:dev -- --with-history).');
  else if (!days) console.log(`El historial demo ya está al día (${orders} pedidos).`);
  else console.log(`Historial demo actualizado: ${orders} pedidos movidos ${days} día(s) hacia adelante (hasta ayer).`);
}

main().catch((err) => { console.error('[demo-refresh]', err.message); process.exitCode = 1; }).finally(() => pool.end());
