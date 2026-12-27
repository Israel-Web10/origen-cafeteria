// Avisos al celular o computadora del personal (Web Push): llegan aunque el panel esté cerrado.
// Las claves VAPID se crean solas la primera vez (tabla app_secrets) o se fijan con VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY.
const { query, one } = require('../config/db');
const env = require('../config/env');
const { badRequest } = require('../utils/errors');
const logger = require('../utils/logger');

// Solo se envía a los servicios de avisos de los navegadores: así nadie usa el servidor para llamar a otra dirección
const PUSH_HOSTS = ['.googleapis.com', '.push.apple.com', '.mozilla.com', '.notify.windows.com'];
const MAX_DEVICES_PER_USER = 10;

// web-push es un módulo ES: se carga con import() la primera vez que hace falta (Vercel no admite require() de uno)
let library;
const webPush = () => (library ??= import('web-push').then((m) => m.default || m));

let cached = null;
async function vapidKeys() {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (pub && priv) return { publicKey: pub, privateKey: priv };
  if (cached) return cached;
  let row = await one("SELECT value FROM app_secrets WHERE key = 'vapid'");
  if (!row) {
    // Si dos procesos las crean a la vez, gana la primera que se guarda
    await query("INSERT INTO app_secrets (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING", [JSON.stringify((await webPush()).generateVAPIDKeys())]);
    row = await one("SELECT value FROM app_secrets WHERE key = 'vapid'");
  }
  cached = JSON.parse(row.value);
  return cached;
}
const publicKey = async () => (await vapidKeys()).publicKey;

async function subscribe({ endpoint, keys, label }, user) {
  let url;
  try { url = new URL(endpoint); } catch { throw badRequest('push_invalid', 'No se pudieron activar los avisos en este navegador.'); }
  if (url.protocol !== 'https:' || !PUSH_HOSTS.some((h) => `.${url.hostname}`.endsWith(h))) {
    throw badRequest('push_unsupported', 'Este navegador no es compatible con los avisos.');
  }
  await query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, label) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, label = EXCLUDED.label`,
    [user.id, endpoint, keys.p256dh, keys.auth, label ?? null]);
  await query(`DELETE FROM push_subscriptions WHERE user_id = $1 AND id NOT IN (
                 SELECT id FROM push_subscriptions WHERE user_id = $1 ORDER BY id DESC LIMIT ${MAX_DEVICES_PER_USER})`, [user.id]);
}

const unsubscribe = (endpoint, user) => query('DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2', [endpoint, user.id]);

const short = (v, max) => { const s = String(v || '').replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };

async function deliver(payload) {
  const devices = await query(
    `SELECT s.id, s.endpoint, s.p256dh, s.auth FROM push_subscriptions s JOIN users u ON u.id = s.user_id
      WHERE u.active AND u.role IN ('manager','admin')`);
  if (!devices.length) return { sent: 0 };
  const [keys, webpush] = await Promise.all([vapidKeys(), webPush()]);
  const body = JSON.stringify({ title: short(payload.title, 80), body: short(payload.body, 200), url: payload.url, tag: payload.tag });
  const origin = env.corsOrigins[0];
  const options = {
    vapidDetails: { subject: /^https:\/\//.test(origin) ? origin : 'mailto:avisos@example.com', ...keys },
    TTL: 24 * 3600, urgency: 'high', timeout: 5000,
  };
  let sent = 0;
  await Promise.all(devices.map(async (d) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, body, options);
      sent++;
      await query('UPDATE push_subscriptions SET last_ok_at = now() WHERE id = $1', [d.id]);
    } catch (err) {
      // 404/410: esa persona quitó los avisos o desinstaló el panel
      if ([404, 410].includes(err.statusCode)) await query('DELETE FROM push_subscriptions WHERE id = $1', [d.id]);
      else logger.warn('push.failed', { status: err.statusCode, message: err.message });
    }
  }));
  return { sent };
}

/** Avisa al personal. Nunca hace fallar la acción que lo provocó (un pedido, un mensaje…). */
async function notifyStaff(payload) {
  if (process.env.NODE_ENV === 'test') return;
  const work = deliver(payload).catch((err) => logger.warn('push.failed', { message: err.message }));
  // En Vercel la función se congela al responder: hay que esperar. En un servidor propio sigue en segundo plano.
  if (process.env.VERCEL) await work;
}

module.exports = { publicKey, subscribe, unsubscribe, notifyStaff };
