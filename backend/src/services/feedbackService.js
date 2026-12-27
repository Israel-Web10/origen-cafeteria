// Buzón de sugerencias, quejas y felicitaciones: lo escribe cualquiera y solo lo lee el personal.
const { query, one, withTransaction } = require('../config/db');
const { notFound } = require('../utils/errors');
const audit = require('./auditService');
const push = require('./pushService');

const TITLES = { sugerencia: 'Nueva sugerencia', queja: 'Nueva queja', felicitacion: 'Nueva felicitación' };

async function create(data, user) {
  const row = await one(
    `INSERT INTO feedback (kind, message, name, contact, order_number, locale) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
    [data.kind, data.message, data.name || user?.name || null, data.contact || null, data.order_number || null, data.locale || 'es']);
  await push.notifyStaff({ title: TITLES[data.kind], body: data.message, url: `/admin/buzon?ver=${row.id}`, tag: `buzon-${row.id}` });
  return { id: row.id };
}

async function list({ kind, status, limit = 50, offset = 0 }, user) {
  const rows = await query(
    `SELECT f.*, u.name AS handled_by_name, COUNT(*) OVER()::int AS total_count
       FROM feedback f LEFT JOIN users u ON u.id = f.handled_by
      WHERE ($1::text IS NULL OR f.kind = $1) AND ($2::text IS NULL OR f.status = $2)
      ORDER BY CASE f.status WHEN 'nuevo' THEN 0 WHEN 'en_proceso' THEN 1 ELSE 2 END, f.created_at DESC LIMIT $3 OFFSET $4`,
    [kind ?? null, status ?? null, limit, offset]);
  return {
    feedback: rows.map(({ total_count: _t, ...r }) => (user.demo && r.contact ? { ...r, contact: '•••' } : r)),
    total: rows[0]?.total_count ?? 0,
  };
}

async function update(id, { status, staff_note }, req) {
  return withTransaction(async (client) => {
    const before = await one('SELECT status, staff_note FROM feedback WHERE id = $1 FOR UPDATE', [id], client);
    if (!before) throw notFound('feedback_not_found', 'Mensaje no encontrado.');
    const after = await one(
      `UPDATE feedback SET status = COALESCE($2, status), staff_note = COALESCE($3, staff_note), handled_by = $4 WHERE id = $1 RETURNING *`,
      [id, status ?? null, staff_note ?? null, req.user.id], client);
    await audit.record({ req, action: 'feedback.update', entity: 'feedback', entityId: id, before, after: { status: after.status, staff_note: after.staff_note } }, client);
    return after;
  });
}

/** Pendientes de todo el panel: alimenta las insignias del menú y la campana. */
async function pending() {
  return one(
    `SELECT (SELECT COUNT(*)::int FROM orders WHERE status = 'pendiente') AS orders,
            (SELECT COUNT(*)::int FROM payments WHERE status = 'en_verificacion') AS payments,
            (SELECT COUNT(*)::int FROM chats WHERE status IN ('waiting','staff') AND staff_unread > 0) AS chats,
            (SELECT COUNT(*)::int FROM feedback WHERE status = 'nuevo') AS feedback,
            (SELECT MAX(id)::int FROM orders) AS last_order_id`);
}

module.exports = { create, list, update, pending };
