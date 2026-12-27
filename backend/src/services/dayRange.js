// Filtros "Desde / Hasta" de los listados del panel (pedidos, pagos, movimientos, auditoría).
//
// El panel envía fechas (AAAA-MM-DD) del calendario del NEGOCIO. Antes se comparaban como instantes en UTC y el
// "hasta" excluía ese día: elegir Desde = Hasta = 29/11 no mostraba nada, y el cierre de caja de un día traía
// pedidos de las 20:00–24:00 del día anterior (La Paz = UTC-4). Aquí se convierten en el instante en que empieza el
// día "desde" y el instante en que termina el día "hasta", ambos en la zona horaria configurada.
const { one } = require('../config/db');
const settingsService = require('./settingsService');

async function localDayRange(from, to) {
  if (!from && !to) return { from: null, to: null };
  const tz = (await settingsService.getAll()).timezone || 'America/Toronto';
  const r = await one(
    `SELECT CASE WHEN $1::date IS NULL THEN NULL ELSE ($1::date)::timestamp AT TIME ZONE $3 END AS f,
            CASE WHEN $2::date IS NULL THEN NULL ELSE (($2::date) + 1)::timestamp AT TIME ZONE $3 END AS t`,
    [from ?? null, to ?? null, tz]
  );
  return { from: r.f, to: r.t };
}

module.exports = { localDayRange };
