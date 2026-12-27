// Conversaciones del chat. Mientras el estado es "bot" responde el asistente; cuando pasa a una persona
// ("waiting" → "staff") el asistente se calla y los mensajes van a la bandeja del panel.
const crypto = require('crypto');
const { query, one, withTransaction } = require('../config/db');
const { notFound, conflict } = require('../utils/errors');
const bot = require('./chatBot');
const settingsService = require('./settingsService');
const { isOpenAt } = require('./orderingStatus');
const push = require('./pushService');
const audit = require('./auditService');

const MISSES_TO_ESCALATE = 2;
const HISTORY = 200;

const SYSTEM = {
  es: { now: 'Listo, ya avisé al equipo. Una persona seguirá la conversación aquí mismo.',
    later: 'Listo, tu mensaje quedó para el equipo. Ahora el local está cerrado: te responderán aquí al abrir.',
    contact: 'Si cierras la página, deja tu correo o teléfono para que te contacten.',
    closed: 'La conversación se cerró. Si necesitas algo más, escribe y empezamos de nuevo.' },
  en: { now: 'Done, I’ve notified the team. A person will continue right here.',
    later: 'Done, your message is with the team. The shop is closed right now: they’ll reply here when it opens.',
    contact: 'If you close the page, leave your email or phone so they can reach you.',
    closed: 'This conversation was closed. If you need anything else, just write and we’ll start again.' },
  fr: { now: 'C’est fait, l’équipe est prévenue. Une personne poursuivra ici même.',
    later: 'C’est fait, votre message est transmis. La boutique est fermée : l’équipe répondra ici à l’ouverture.',
    contact: 'Si vous fermez la page, laissez un courriel ou un téléphone pour être recontacté.',
    closed: 'La conversation est terminée. Écrivez-nous si vous avez besoin d’autre chose.' },
};
const sys = (locale) => SYSTEM[locale] || SYSTEM.es;

const add = (client, chatId, sender, body, { options = [], staffId = null } = {}) => one(
  `INSERT INTO chat_messages (chat_id, sender, body, options, staff_id) VALUES ($1,$2,$3,$4,$5) RETURNING id, sender, body, options, created_at`,
  [chatId, sender, body.slice(0, 2000), JSON.stringify(options), staffId], client);

const byToken = (token, client, lock = false) => one(`SELECT * FROM chats WHERE token = $1 ${lock ? 'FOR UPDATE' : ''}`, [String(token || '')], client);
const messagesOf = (chatId, after = 0, client = undefined) => query(
  `SELECT * FROM (
     SELECT m.id, m.sender, m.body, m.options, m.created_at, split_part(u.name, ' ', 1) AS staff_name
       FROM chat_messages m LEFT JOIN users u ON u.id = m.staff_id
      WHERE m.chat_id = $1 AND m.id > $2 ORDER BY m.id DESC LIMIT ${HISTORY}) x ORDER BY id`, [chatId, after], client);
const publicChat = (c) => ({ status: c.status, name: c.name, has_contact: Boolean(c.contact) });

async function escalate(client, chat) {
  const settings = await settingsService.getAll();
  const open = isOpenAt(settings.opening_hours, settings.timezone);
  const text = sys(chat.locale);
  // El contacto solo se pide a quien todavía no lo dio
  await add(client, chat.id, 'bot', [text[open ? 'now' : 'later'], chat.contact ? '' : text.contact].filter(Boolean).join(' '));
  return one(`UPDATE chats SET status = 'waiting', misses = 0, staff_unread = staff_unread + 1, last_message_at = now() WHERE id = $1 RETURNING *`, [chat.id], client);
}

/** Mensaje de la persona. Crea la conversación si no trae un token válido. */
async function send({ token, message, locale, after = 0 }, user) {
  let notify = null;
  const result = await withTransaction(async (client) => {
    let chat = token ? await byToken(token, client, true) : null;
    if (chat?.status === 'closed') chat = null; // una conversación cerrada no se reabre: empieza otra
    const isNew = !chat;
    if (!chat) {
      chat = await one(`INSERT INTO chats (token, user_id, name, contact, locale) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [crypto.randomBytes(24).toString('base64url'), user?.id ?? null, user?.name ?? null, user?.email ?? null, locale || 'es'], client);
    }
    await add(client, chat.id, 'client', message);
    if (chat.status === 'bot') {
      const r = await bot.reply(message, chat.locale);
      const misses = r.understood ? 0 : chat.misses + 1;
      if (r.escalate || misses >= MISSES_TO_ESCALATE) {
        chat = await escalate(client, chat);
        notify = { chat, body: message };
      } else {
        await add(client, chat.id, 'bot', r.text, { options: r.options });
        chat = await one('UPDATE chats SET misses = $2, last_message_at = now() WHERE id = $1 RETURNING *', [chat.id, misses], client);
      }
    } else {
      chat = await one('UPDATE chats SET staff_unread = staff_unread + 1, last_message_at = now() WHERE id = $1 RETURNING *', [chat.id], client);
      notify = { chat, body: message };
    }
    return { token: chat.token, chat: publicChat(chat), messages: await messagesOf(chat.id, isNew ? 0 : after, client) };
  });
  if (notify) await push.notifyStaff({ title: `Chat: ${notify.chat.name || 'Cliente'}`, body: notify.body, url: `/admin/mensajes?chat=${notify.chat.id}`, tag: `chat-${notify.chat.id}` });
  return result;
}

/** La persona pide atención humana y, si quiere, deja sus datos. */
async function askHuman({ token, name, contact, locale, after = 0 }, user) {
  let notify = null;
  const result = await withTransaction(async (client) => {
    let chat = token ? await byToken(token, client, true) : null;
    if (!chat || chat.status === 'closed') {
      chat = await one(`INSERT INTO chats (token, user_id, name, contact, locale) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [crypto.randomBytes(24).toString('base64url'), user?.id ?? null, user?.name ?? null, user?.email ?? null, locale || 'es'], client);
      after = 0;
    }
    if (name || contact) {
      chat = await one('UPDATE chats SET name = COALESCE($2, name), contact = COALESCE($3, contact) WHERE id = $1 RETURNING *', [chat.id, name || null, contact || null], client);
    }
    if (chat.status === 'bot') { chat = await escalate(client, chat); notify = chat; }
    return { token: chat.token, chat: publicChat(chat), messages: await messagesOf(chat.id, after, client) };
  });
  if (notify) await push.notifyStaff({ title: 'Un cliente pide hablar con una persona', body: notify.name || 'Abre el chat para responder', url: `/admin/mensajes?chat=${notify.id}`, tag: `chat-${notify.id}` });
  return result;
}

async function sync({ token, after = 0 }) {
  const chat = await byToken(token);
  if (!chat) throw notFound('chat_not_found', 'Conversación no encontrada.');
  return { token: chat.token, chat: publicChat(chat), messages: await messagesOf(chat.id, after) };
}

// ---------- Panel ----------

/** El correo o teléfono de quien escribe no se muestra en la demostración pública. */
const forStaff = (c, user) => { const { token: _token, ...rest } = c; return user.demo ? { ...rest, contact: rest.contact ? '•••' : null } : rest; };

async function list({ status, limit = 50, offset = 0 }, user) {
  const rows = await query(
    `SELECT c.*, m.body AS last_body, m.sender AS last_sender, COUNT(*) OVER()::int AS total_count
       FROM chats c LEFT JOIN LATERAL (SELECT body, sender FROM chat_messages WHERE chat_id = c.id ORDER BY id DESC LIMIT 1) m ON TRUE
      WHERE ($1::text IS NULL OR c.status = $1 OR ($1 = 'open' AND c.status IN ('waiting','staff')))
      ORDER BY (c.status = 'waiting') DESC, c.last_message_at DESC LIMIT $2 OFFSET $3`,
    [status ?? null, limit, offset]);
  return { chats: rows.map(({ total_count: _t, ...r }) => forStaff(r, user)), total: rows[0]?.total_count ?? 0 };
}

async function open(id, { after = 0 }, user) {
  const chat = user.demo
    ? await one('SELECT * FROM chats WHERE id = $1', [id])
    : await one('UPDATE chats SET staff_unread = 0 WHERE id = $1 RETURNING *', [id]);
  if (!chat) throw notFound('chat_not_found', 'Conversación no encontrada.');
  return { chat: forStaff(chat, user), messages: await messagesOf(id, after) };
}

async function staffReply(id, message, req) {
  return withTransaction(async (client) => {
    const chat = await one('SELECT * FROM chats WHERE id = $1 FOR UPDATE', [id], client);
    if (!chat) throw notFound('chat_not_found', 'Conversación no encontrada.');
    if (chat.status === 'closed') throw conflict('chat_closed', 'Esta conversación está cerrada.');
    const m = await add(client, id, 'staff', message, { staffId: req.user.id });
    await client.query(`UPDATE chats SET status = 'staff', staff_unread = 0, last_message_at = now() WHERE id = $1`, [id]);
    return { ...m, staff_name: req.user.name.split(' ')[0] };
  });
}

/** Cerrar la conversación o devolverla al asistente. */
async function setStatus(id, status, req) {
  return withTransaction(async (client) => {
    const before = await one('SELECT * FROM chats WHERE id = $1 FOR UPDATE', [id], client);
    if (!before) throw notFound('chat_not_found', 'Conversación no encontrada.');
    if (before.status === 'closed') throw conflict('chat_closed', 'Esta conversación está cerrada.');
    if (status === 'closed') await add(client, id, 'bot', sys(before.locale).closed);
    const chat = await one('UPDATE chats SET status = $2, misses = 0, staff_unread = 0 WHERE id = $1 RETURNING *', [id, status], client);
    await audit.record({ req, action: `chat.${status}`, entity: 'chat', entityId: id, before: { status: before.status }, after: { status } }, client);
    return forStaff(chat, req.user);
  });
}

module.exports = { send, askHuman, sync, list, open, staffReply, setStatus };
