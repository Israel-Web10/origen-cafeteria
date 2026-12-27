// Cola de trabajos largos en PostgreSQL (migración 004). Hoy la usan los reportes PDF/Excel.
//
//   API  ──enqueueReport()──▶  tabla jobs (queued)  ──claimNext()──▶  proceso trabajador ──run()──▶ archivo privado
//
// La petición HTTP solo inserta una fila y responde al instante; el proceso trabajador (src/jobs/worker.js)
// genera el archivo sin bloquear a los demás usuarios. Si el trabajador se cae a mitad de un trabajo, este
// vuelve a la cola tras STALE_MINUTES (máximo MAX_ATTEMPTS intentos).
const crypto = require('crypto');
const { Writable } = require('stream');
const { query, one } = require('../config/db');
const reports = require('./reportService');
const storage = require('./storageService');
const audit = require('./auditService');
const settingsService = require('./settingsService');
const logger = require('../utils/logger');
const { wakeJobWorker } = require('../jobs/supervisor');
const { notFound, forbidden } = require('../utils/errors');

const MAX_ATTEMPTS = 3;
const STALE_MINUTES = 10;
const KEEP_HOURS = 24;
const CHANNEL = 'origen_jobs';

/** JSON con las claves ordenadas: el mismo pedido produce siempre la misma huella. */
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
const fingerprint = (userId, params) => `report:${userId}:${crypto.createHash('sha256').update(stable(params)).digest('hex').slice(0, 40)}`;

/** Lo que ve el panel de un trabajo (sin claves internas de almacenamiento). */
function view(job) {
  if (!job) return null;
  const { result_key: _key, dedupe_key: _dedupe, ...rest } = job;
  return { ...rest, ready: job.status === 'done' };
}

/** Solo un administrador puede generar el reporte de auditoría (el gerente no ve la bitácora). */
function assertCanGenerate(type, user) {
  if (type === 'audit' && user.role !== 'admin') throw forbidden('Solo un administrador puede generar el reporte de auditoría.');
}

/**
 * Encola un reporte. Si el mismo usuario ya pidió exactamente el mismo y sigue en cola o en curso,
 * devuelve ese trabajo (reused = true) en vez de crear otro.
 */
async function enqueueReport({ type, format, params, user, req }) {
  assertCanGenerate(type, user);
  const payload = { type, format, query: params };
  const key = fingerprint(user.id, payload);
  const active = () => one(`SELECT * FROM jobs WHERE dedupe_key = $1 AND status IN ('queued', 'running')`, [key]);
  const existing = await active();
  if (existing) {
    wakeJobWorker(); // por si quedó a medias al caerse el trabajador
    return { job: view(existing), reused: true };
  }
  let job;
  try {
    job = await one(
      `INSERT INTO jobs (kind, params, dedupe_key, created_by) VALUES ('report', $1, $2, $3) RETURNING *`,
      [payload, key, user.id]
    );
  } catch (err) {
    // Dos clics en el mismo instante: el índice único deja pasar uno y el otro recibe ese mismo trabajo
    if (err.code === '23505') return { job: view(await active()), reused: true };
    throw err;
  }
  await audit.record({ req, action: 'report.generate', entity: 'report', entityId: `${type}.${format}`, after: { query: params, job: job.id } });
  // Sin proceso trabajador (Vercel): el reporte se genera en esta misma petición
  if (process.env.JOBS_WORKER === 'inline') { await runNow(job.id); return { job: view(await one('SELECT * FROM jobs WHERE id = $1', [job.id])), reused: false }; }
  await query(`NOTIFY ${CHANNEL}`).catch(() => {}); // despierta al trabajador al instante; si falla, igual lo toma al sondear
  wakeJobWorker();
  return { job: view(job), reused: false };
}

/** Toma el siguiente trabajo pendiente. Dos trabajadores nunca toman el mismo (SKIP LOCKED). */
async function claimNext() {
  return one(
    `UPDATE jobs SET status = 'running', started_at = now(), attempts = attempts + 1
      WHERE id = (SELECT id FROM jobs WHERE status = 'queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING *`
  );
}

/** Toma y ejecuta un trabajo concreto (modo sin proceso trabajador). */
async function runNow(id) {
  const job = await one(`UPDATE jobs SET status = 'running', started_at = now(), attempts = attempts + 1 WHERE id = $1 AND status = 'queued' RETURNING *`, [id]);
  if (job) await run(job);
}

function collect(render) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const sink = new Writable({ write(chunk, _enc, cb) { chunks.push(chunk); cb(); } });
    sink.on('finish', () => resolve(Buffer.concat(chunks)));
    sink.on('error', reject);
    Promise.resolve(render(sink)).catch(reject);
  });
}

/** Genera el archivo de un trabajo ya tomado y lo deja listo para descargar. */
async function run(job) {
  const started = Date.now();
  try {
    const { type, format, query: params } = job.params;
    const user = await one('SELECT id, name, email, role FROM users WHERE id = $1', [job.created_by]);
    if (!user) throw new Error('El usuario que pidió el reporte ya no existe.');
    assertCanGenerate(type, user);
    const report = await reports.build(type, params, user);
    const buffer = await collect((sink) => (format === 'pdf' ? reports.renderPdf(report, sink) : reports.renderXlsx(report, sink)));
    const key = await storage.saveReport(buffer, format);
    const name = `origen-${type}-${report.rows.length ? params.period || 'monthly' : 'vacio'}-${new Date().toISOString().slice(0, 10)}.${format}`;
    await query(
      `UPDATE jobs SET status = 'done', finished_at = now(), result_key = $2, result_name = $3, result_size = $4, rows_count = $5, error = NULL
        WHERE id = $1`,
      [job.id, key, name, buffer.length, report.rows.length]
    );
    logger.info('jobs.done', { id: job.id, type, format, rows: report.rows.length, ms: Date.now() - started });
  } catch (err) {
    const permanent = err.status && err.status < 500; // datos inválidos o sin permiso: reintentar no sirve
    const failed = permanent || job.attempts >= MAX_ATTEMPTS;
    // Al panel solo llega un mensaje pensado para el usuario; el detalle técnico queda en el registro
    const shown = permanent ? String(err.message) : 'No se pudo generar el reporte. Intenta de nuevo en unos minutos.';
    await query(
      `UPDATE jobs SET status = $2, finished_at = CASE WHEN $2 = 'failed' THEN now() END, error = $3 WHERE id = $1`,
      [job.id, failed ? 'failed' : 'queued', shown.slice(0, 300)]
    );
    logger.error('jobs.failed', { id: job.id, attempt: job.attempts, retry: !failed, message: err.message });
  }
}

/** Devuelve a la cola lo que un trabajador caído dejó a medias, y borra archivos vencidos. */
async function housekeeping() {
  await query(
    `UPDATE jobs SET status = CASE WHEN attempts >= $1 THEN 'failed' ELSE 'queued' END,
            finished_at = CASE WHEN attempts >= $1 THEN now() END,
            error = 'El trabajador se detuvo a mitad del trabajo.'
      WHERE status = 'running' AND started_at < now() - make_interval(mins => $2)`,
    [MAX_ATTEMPTS, STALE_MINUTES]
  );
  const expired = await query(
    `SELECT id, result_key FROM jobs WHERE status IN ('done', 'failed') AND finished_at < now() - make_interval(hours => $1)`,
    [KEEP_HOURS]
  );
  for (const job of expired) {
    if (job.result_key) await storage.remove('private', job.result_key).catch(() => {});
  }
  if (expired.length) await query('DELETE FROM jobs WHERE id = ANY($1::bigint[])', [expired.map((j) => j.id)]);
  // Privacidad: las conversaciones y los mensajes del buzón ya resueltos se borran al cumplir el plazo de conservación
  const months = Number((await settingsService.getAll()).data_retention_months) || 24;
  await query(`DELETE FROM chats WHERE last_message_at < now() - make_interval(months => $1)`, [months]);
  await query(`DELETE FROM feedback WHERE status = 'resuelto' AND updated_at < now() - make_interval(months => $1)`, [months]);
  return { expired: expired.length };
}

/** Un trabajo es visible para quien lo pidió y para el administrador. */
async function getForUser(id, user) {
  const job = await one('SELECT * FROM jobs WHERE id = $1', [id]);
  if (!job || (job.created_by !== user.id && user.role !== 'admin')) throw notFound('job_not_found', 'Reporte no encontrado.');
  return job;
}

async function listForUser(user) {
  const rows = await query(
    `SELECT * FROM jobs WHERE created_by = $1 AND created_at > now() - make_interval(hours => $2) ORDER BY created_at DESC LIMIT 20`,
    [user.id, KEEP_HOURS]
  );
  return rows.map(view);
}

/** Archivo de un trabajo terminado: { buffer, mime, name } */
async function download(id, user) {
  const job = await getForUser(id, user);
  if (job.status !== 'done' || !job.result_key) throw notFound('job_not_ready', 'El reporte todavía no está listo.');
  const file = await storage.read('private', job.result_key);
  if (!file) throw notFound('job_expired', 'El archivo ya no está disponible. Genera el reporte de nuevo.');
  return { ...file, name: job.result_name };
}

module.exports = {
  enqueueReport, claimNext, run, housekeeping, getForUser, listForUser, download, view,
  CHANNEL, MAX_ATTEMPTS, STALE_MINUTES, KEEP_HOURS,
};
