// ¿La cafetería acepta pedidos en línea AHORA? Lo decide el gerente desde el panel:
//   orders_enabled=false       → pausa manual ("Pausar pedidos"), con un mensaje opcional por idioma
//   orders_within_hours=true   → fuera del horario de atención (opening_hours, en la zona del negocio) no se pide
// La web muestra el aviso, pero quien decide es el servidor: un pedido enviado igual se rechaza con 409.
const { conflict } = require('../utils/errors');

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Día ('mon'…'sun') y hora 'HH:MM' de un instante en la zona horaria del negocio. */
function localNow(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return { day: get('weekday').toLowerCase().slice(0, 3), time: `${hour}:${get('minute')}` };
}

/** true si el local está abierto en ese instante. Un horario ilegible no bloquea los pedidos. */
function isOpenAt(hoursJson, timeZone = 'America/Toronto', date = new Date()) {
  let hours;
  try { hours = JSON.parse(hoursJson); } catch { return true; }
  if (!hours || !DAYS.every((d) => Array.isArray(hours[d]))) return true;
  const { day, time } = localNow(timeZone, date);
  return (hours[day] || []).some(([from, to]) => time >= from && time < to);
}

/** { accepting, reason: null | 'paused' | 'closed' } */
function orderingStatus(settings, date = new Date()) {
  if (settings.orders_enabled === 'false') return { accepting: false, reason: 'paused' };
  if (settings.orders_within_hours === 'true' && !isOpenAt(settings.opening_hours, settings.timezone || 'America/Toronto', date)) {
    return { accepting: false, reason: 'closed' };
  }
  return { accepting: true, reason: null };
}

function assertAcceptingOrders(settings, date = new Date()) {
  const { reason } = orderingStatus(settings, date);
  if (reason === 'paused') {
    throw conflict('orders_paused', settings.orders_paused_message_es || 'Por ahora no estamos recibiendo pedidos en línea.');
  }
  if (reason === 'closed') throw conflict('orders_closed', 'El local está cerrado: los pedidos en línea se reciben en el horario de atención.');
}

module.exports = { isOpenAt, orderingStatus, assertAcceptingOrders, localNow };
