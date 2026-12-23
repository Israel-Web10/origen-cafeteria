const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query, one, withTransaction } = require('../config/db');
const { signToken } = require('../middleware/auth');
const { badRequest, notFound, conflict, HttpError } = require('../utils/errors');
const audit = require('./auditService');
const totp = require('./totpService');
const push = require('./pushService');
const settingsService = require('./settingsService');

const BCRYPT_COST = 12;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const PUBLIC_COLS = 'id, name, email, phone, role, active, preferred_locale, last_login_at, created_at, totp_enabled';

// Hash ficticio para igualar el tiempo de respuesta cuando el correo no existe
// (evita enumerar cuentas midiendo tiempos).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_COST);

async function register({ name, email, password, phone, preferred_locale }) {
  const exists = await one('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
  if (exists) throw conflict('email_taken', 'Ya existe una cuenta registrada con ese correo.');
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await one(
    `INSERT INTO users (name, email, password_hash, phone, role, preferred_locale)
     VALUES ($1, lower($2), $3, $4, 'client', $5) RETURNING ${PUBLIC_COLS}, token_version`,
    [name, email, hash, phone ?? null, preferred_locale ?? 'es']
  );
  const token = signToken(user);
  delete user.token_version;
  return { user, token };
}

/** Suma un intento fallido; al quinto bloquea la cuenta. Contador ATÓMICO: con intentos simultáneos cada uno suma. */
async function registerFailure(userId, ip) {
  const row = await one(
    `UPDATE users
        SET failed_logins = CASE WHEN failed_logins + 1 >= $2 THEN 0 ELSE failed_logins + 1 END,
            locked_until  = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END
      WHERE id = $1
    RETURNING (locked_until IS NOT NULL AND locked_until > now()) AS locked`,
    [userId, MAX_FAILED, LOCK_MINUTES]
  );
  if (row?.locked) await audit.record({ userId, req: { ip }, action: 'auth.locked', entity: 'user', entityId: userId });
}

/** Comprueba el código de 6 dígitos o un código de respaldo (que se gasta). La marca de uso es atómica. */
async function checkSecondFactor(user, code) {
  const step = totp.verify(totp.open(user.totp_secret), code, user.totp_last_step);
  if (step !== null) {
    return Boolean(await one('UPDATE users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING id', [user.id, step]));
  }
  const hash = totp.hashBackup(code);
  return Boolean(await one('UPDATE users SET totp_backup_codes = array_remove(totp_backup_codes, $2) WHERE id = $1 AND $2 = ANY(totp_backup_codes) RETURNING id', [user.id, hash]));
}

async function login({ email, password, code }, ip) {
  const user = await one('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
  const invalid = new HttpError(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
  if (!user) { await bcrypt.compare(password, DUMMY_HASH); throw invalid; }
  const ok = await bcrypt.compare(password, user.password_hash);
  // Cuenta bloqueada: la misma respuesta que una contraseña incorrecta (no revela qué correos existen) y
  // ni siquiera la contraseña correcta entra hasta que pase el bloqueo.
  if (user.locked_until && new Date(user.locked_until) > new Date()) throw invalid;
  if (!ok || !user.active) {
    if (!ok) await registerFailure(user.id, ip);
    throw invalid;
  }
  if (user.totp_enabled) {
    if (!code) throw new HttpError(401, 'totp_required', 'Escribe el código de 6 dígitos de tu aplicación.');
    if (!(await checkSecondFactor(user, code))) {
      await registerFailure(user.id, ip);
      throw new HttpError(401, 'totp_invalid', 'El código no es correcto o ya se usó.');
    }
  }
  if (user.role !== 'client') {
    // Entradas del personal: quedan en la bitácora, y si la dirección es nueva para esa cuenta avisa al celular
    const known = await one("SELECT 1 FROM audit_log WHERE user_id = $1 AND action = 'auth.login' AND ip = $2 LIMIT 1", [user.id, String(ip || '')]);
    const any = known || await one("SELECT 1 FROM audit_log WHERE user_id = $1 AND action = 'auth.login' LIMIT 1", [user.id]);
    await audit.record({ userId: user.id, req: { ip }, action: 'auth.login', entity: 'user', entityId: user.id });
    if (!known && any) await push.notifyStaff({ title: 'Entrada al panel desde un lugar nuevo', body: `${user.name} entró desde ${ip}. Si no fue esa persona, cambia su contraseña.`, url: '/admin/auditoria', tag: 'login' });
  }
  await query('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id]);
  const token = signToken(user);
  const safe = await one(`SELECT ${PUBLIC_COLS} FROM users WHERE id = $1`, [user.id]);
  return { user: safe, token };
}

/**
 * Entrada de demostración (solo con DEMO_MODE=true, para la vista previa pública): crea o reutiliza un
 * gerente de demostración cuya contraseña es aleatoria e imposible de usar, y entrega una sesión de SOLO
 * LECTURA (ver middleware/auth.js). Nunca entrega el rol de administrador: no hay acceso a usuarios ni auditoría.
 */
async function demoLogin() {
  // Solo en una instalación sembrada como vista previa (seed-dev --preview). Así, activar DEMO_MODE por error
  // sobre la base del negocio real no expone sus datos.
  const marker = await one("SELECT value FROM settings WHERE key = 'demo_instance'");
  if (marker?.value !== 'true') throw new HttpError(403, 'demo_unavailable', 'La demostración solo funciona en una instalación de vista previa.');
  const email = 'gerente-demo@origen.demo';
  let user = await one('SELECT * FROM users WHERE email = $1', [email]);
  if (!user) {
    const hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_COST);
    user = await one(
      `INSERT INTO users (name, email, password_hash, role) VALUES ('Gerente (demostración)', $1, $2, 'manager')
       ON CONFLICT ((lower(email))) DO UPDATE SET active = TRUE RETURNING *`,
      [email, hash]
    );
  }
  if (user.role !== 'manager' || !user.active) throw new HttpError(403, 'demo_unavailable', 'La demostración no está disponible.');
  const safe = await one(`SELECT ${PUBLIC_COLS} FROM users WHERE id = $1`, [user.id]);
  return { user: { ...safe, demo: true }, token: signToken(user, { demo: true }) };
}

async function getById(id) {
  return one(`SELECT ${PUBLIC_COLS} FROM users WHERE id = $1`, [id]);
}

async function updateProfile(id, { name, phone, preferred_locale }) {
  return one(
    `UPDATE users SET name = COALESCE($2, name), phone = COALESCE($3, phone), preferred_locale = COALESCE($4, preferred_locale)
      WHERE id = $1 RETURNING ${PUBLIC_COLS}`,
    [id, name ?? null, phone ?? null, preferred_locale ?? null]
  );
}

/** Cambia la contraseña e invalida todas las sesiones anteriores. */
async function changePassword(id, { current_password, new_password }, req) {
  const user = await one('SELECT * FROM users WHERE id = $1', [id]);
  if (!user || !(await bcrypt.compare(current_password, user.password_hash))) {
    throw badRequest('wrong_password', 'La contraseña actual no es correcta.');
  }
  const hash = await bcrypt.hash(new_password, BCRYPT_COST);
  const updated = await one(
    'UPDATE users SET password_hash = $2, token_version = token_version + 1 WHERE id = $1 RETURNING id, role, token_version',
    [id, hash]
  );
  await audit.record({ req, action: 'auth.password_changed', entity: 'user', entityId: id });
  return { token: signToken(updated) };
}

// ---------- Doble factor ----------

/** Genera un secreto nuevo (todavía sin activar). Solo se muestra esta vez. */
async function totpStart(id) {
  const user = await one('SELECT id, email, totp_enabled FROM users WHERE id = $1', [id]);
  if (user.totp_enabled) throw conflict('totp_already', 'El doble factor ya está activo.');
  const secret = totp.newSecret();
  await query('UPDATE users SET totp_secret = $2, totp_last_step = NULL WHERE id = $1', [id, totp.seal(secret)]);
  const { business_name: issuer } = await settingsService.getAll();
  return { secret, uri: totp.uri(secret, user.email, issuer || 'ORIGEN') };
}

/** Lo activa cuando la persona demuestra que su aplicación genera el código correcto. */
async function totpEnable(id, { code }, req) {
  const user = await one('SELECT * FROM users WHERE id = $1', [id]);
  if (user.totp_enabled) throw conflict('totp_already', 'El doble factor ya está activo.');
  const step = user.totp_secret ? totp.verify(totp.open(user.totp_secret), code) : null;
  if (step === null) throw badRequest('totp_invalid', 'El código no es correcto o ya se usó.');
  const codes = totp.newBackupCodes();
  await query('UPDATE users SET totp_enabled = TRUE, totp_last_step = $2, totp_backup_codes = $3 WHERE id = $1', [id, step, codes.map(totp.hashBackup)]);
  await audit.record({ req, action: 'auth.totp_enabled', entity: 'user', entityId: id });
  return { backup_codes: codes };
}

async function totpDisable(id, { password }, req) {
  const user = await one('SELECT * FROM users WHERE id = $1', [id]);
  if (!(await bcrypt.compare(password, user.password_hash))) throw badRequest('wrong_password', 'La contraseña no es correcta.');
  await query("UPDATE users SET totp_enabled = FALSE, totp_secret = NULL, totp_last_step = NULL, totp_backup_codes = '{}' WHERE id = $1", [id]);
  await audit.record({ req, action: 'auth.totp_disabled', entity: 'user', entityId: id });
}

/** Cierra todas las sesiones del usuario (incluida la actual). */
async function logoutAll(id, req) {
  await query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [id]);
  await audit.record({ req, action: 'auth.logout_all', entity: 'user', entityId: id });
}

// ---------- Administración de usuarios ----------

async function list({ role, search, limit = 50, offset = 0 }) {
  const rows = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.active, u.created_at, u.last_login_at,
            (SELECT COUNT(*)::int FROM orders o WHERE o.user_id = u.id) AS orders_count,
            COUNT(*) OVER()::int AS total_count
       FROM users u
      WHERE ($1::text IS NULL OR u.role = $1)
        AND ($2::text IS NULL OR u.name ILIKE $2 OR u.email ILIKE $2)
      ORDER BY u.created_at DESC LIMIT $3 OFFSET $4`,
    [role ?? null, search ? `%${search}%` : null, limit, offset]
  );
  return { users: rows.map(({ total_count: _total, ...r }) => r), total: rows[0]?.total_count ?? 0 };
}

async function adminGet(id, { includeContact }) {
  const user = await getById(id);
  if (!user) throw notFound('user_not_found', 'Usuario no encontrado.');
  const orders = await query(
    `SELECT id, order_number, total_cents, status, payment_status, created_at FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [id]
  );
  if (!includeContact) delete user.phone;
  return { user, orders };
}

/** Cambia rol o estado. Invalida sesiones del afectado. Siempre debe quedar un admin activo. */
async function adminUpdate(id, { role, active }, req) {
  return withTransaction(async (client) => {
    const before = await one(`SELECT ${PUBLIC_COLS} FROM users WHERE id = $1 FOR UPDATE`, [id], client);
    if (!before) throw notFound('user_not_found', 'Usuario no encontrado.');
    if (id === req.user.id && (role && role !== before.role || active === false)) {
      throw badRequest('self_change', 'No puedes cambiar tu propio rol ni desactivarte.');
    }
    const after = await one(
      `UPDATE users SET role = COALESCE($2, role), active = COALESCE($3, active), token_version = token_version + 1
        WHERE id = $1 RETURNING ${PUBLIC_COLS}`,
      [id, role ?? null, active ?? null],
      client
    );
    const { admins } = await one("SELECT COUNT(*)::int AS admins FROM users WHERE role = 'admin' AND active", [], client);
    if (admins < 1) throw conflict('last_admin', 'Debe quedar al menos un administrador activo.');
    await audit.record({ req, action: 'user.update', entity: 'user', entityId: id, before, after }, client);
    return after;
  });
}

/** Crea una cuenta de personal con contraseña temporal (se muestra una sola vez). */
async function createStaff({ name, email, role }, req) {
  const exists = await one('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
  if (exists) throw conflict('email_taken', 'Ya existe una cuenta con ese correo.');
  const temp = crypto.randomBytes(9).toString('base64url') + '9a';
  const hash = await bcrypt.hash(temp, BCRYPT_COST);
  const user = await one(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, lower($2), $3, $4) RETURNING ${PUBLIC_COLS}`,
    [name, email, hash, role]
  );
  await audit.record({ req, action: 'user.create_staff', entity: 'user', entityId: user.id, after: { email, role } });
  return { user, temporary_password: temp };
}

/**
 * Restablece la contraseña de otra persona (olvido de contraseña sin correo).
 * Genera una temporal que se muestra una sola vez, cierra todas sus sesiones y quita el doble factor (la persona
 * pudo perder el teléfono): tendrá que activarlo de nuevo.
 */
async function resetPassword(id, req) {
  if (id === req.user.id) throw badRequest('self_change', 'Para tu propia cuenta usa "Cambiar contraseña" en tu perfil.');
  const user = await one('SELECT id, email FROM users WHERE id = $1', [id]);
  if (!user) throw notFound('user_not_found', 'Usuario no encontrado.');
  const temp = crypto.randomBytes(9).toString('base64url') + '7k';
  await query(
    'UPDATE users SET password_hash = $2, token_version = token_version + 1, failed_logins = 0, locked_until = NULL, ' +
    "totp_enabled = FALSE, totp_secret = NULL, totp_last_step = NULL, totp_backup_codes = '{}' WHERE id = $1",
    [id, await bcrypt.hash(temp, BCRYPT_COST)]
  );
  await audit.record({ req, action: 'user.password_reset', entity: 'user', entityId: id });
  return { temporary_password: temp };
}

// ---------- Privacidad: acceso y eliminación de datos personales ----------

async function exportData(id) {
  const user = await getById(id);
  const orders = await query(
    `SELECT o.order_number, o.created_at, o.status, o.payment_status, o.total_cents, o.currency_code, o.delivery_type,
            o.customer_name, o.customer_phone, o.customer_email, o.tax_cents,
            (SELECT jsonb_agg(jsonb_build_object('product', oi.product_name, 'variant', oi.variant_name, 'quantity', oi.quantity, 'subtotal_cents', oi.subtotal_cents))
               FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM orders o WHERE o.user_id = $1 ORDER BY o.created_at`,
    [id]
  );
  const addresses = await query('SELECT recipient_name, phone, address, reference, created_at FROM delivery_addresses WHERE user_id = $1', [id]);
  const chats = await query(
    `SELECT c.created_at, c.name, c.contact, (SELECT jsonb_agg(jsonb_build_object('sender', m.sender, 'body', m.body, 'at', m.created_at) ORDER BY m.id)
       FROM chat_messages m WHERE m.chat_id = c.id) AS messages FROM chats c WHERE c.user_id = $1 ORDER BY c.id`, [id]);
  return { exported_at: new Date().toISOString(), user, orders, addresses, chats };
}

/**
 * Elimina la cuenta: anonimiza datos personales y conserva los registros de
 * venta (importes, productos, fechas) que pueden ser exigibles contablemente.
 * El plazo y alcance de conservación debe validarlo un profesional (ver docs/LEGAL.md).
 */
async function deleteAccount(id, { password }, req) {
  const user = await one('SELECT * FROM users WHERE id = $1', [id]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw badRequest('wrong_password', 'La contraseña no es correcta.');
  if (user.role === 'admin') {
    const { admins } = await one("SELECT COUNT(*)::int AS admins FROM users WHERE role = 'admin' AND active");
    if (admins <= 1) throw conflict('last_admin', 'No puedes eliminar la única cuenta de administrador.');
  }
  await withTransaction(async (client) => {
    const anonEmail = `eliminado-${id}-${crypto.randomBytes(4).toString('hex')}@invalid.local`;
    await client.query(
      `UPDATE users SET name = 'Cuenta eliminada', email = $2, phone = NULL, active = FALSE, password_hash = $3,
              token_version = token_version + 1 WHERE id = $1`,
      [id, anonEmail, await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 4)]
    );
    await client.query(
      `UPDATE orders SET customer_name = 'Cliente eliminado', customer_phone = '—', customer_email = NULL WHERE user_id = $1`, [id]);
    await client.query(
      `UPDATE delivery_addresses SET recipient_name = '—', phone = '—', address = '—', reference = NULL, latitude = NULL, longitude = NULL WHERE user_id = $1`, [id]);
    await client.query('DELETE FROM chats WHERE user_id = $1', [id]);
    await client.query('DELETE FROM push_subscriptions WHERE user_id = $1', [id]);
    await audit.record({ req, userId: id, action: 'user.deleted_by_owner', entity: 'user', entityId: id }, client);
  });
}

module.exports = {
  register, login, demoLogin, getById, updateProfile, changePassword, logoutAll, totpStart, totpEnable, totpDisable,
  list, adminGet, adminUpdate, createStaff, resetPassword, exportData, deleteAccount, BCRYPT_COST,
};
