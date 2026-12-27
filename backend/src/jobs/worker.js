// Proceso trabajador de la cola (src/services/jobService.js). Corre APARTE de la API: generar un reporte
// grande usa la CPU varios segundos y, dentro de la API, congelaría las respuestas de todos los usuarios.
//
// Lo arranca solo src/cluster.js (producción) o src/server.js (desarrollo). También se puede correr como
// servicio independiente con `npm run worker` y JOBS_WORKER=off en la API (p. ej. un "Background Worker" de Render).
//
// Despierta al instante con LISTEN/NOTIFY; si la base no lo permite (p. ej. un pooler en modo transacción),
// igual revisa la cola cada POLL_MS. Con JOBS_WORKER=on-demand no espera: vacía la cola y se apaga (ver supervisor.js).
require('dotenv').config();
const { Client } = require('pg');
const { pool, buildConfig } = require('../config/db');
const jobs = require('../services/jobService');
const logger = require('../utils/logger');

const POLL_MS = Number(process.env.JOBS_POLL_MS || 2000);
const HOUSEKEEPING_MS = 10 * 60_000;
const ON_DEMAND = process.env.JOBS_WORKER === 'on-demand';

let running = true;
let current = null; // { job, done: Promise } del trabajo en curso
let wake = null;
let listener = null;
const sleep = (ms) => new Promise((resolve) => {
  const timer = setTimeout(resolve, ms);
  wake = () => { clearTimeout(timer); resolve(); };
});

// Conexión PROPIA para LISTEN, fuera del pool: si la base se reinicia, se cierra y se vuelve a abrir con espera
// creciente. (Antes se tomaba del pool y, al fallar, ese hueco del pool nunca se devolvía.)
let retryMs = 2000;
async function listen() {
  if (!running) return;
  const client = new Client(buildConfig());
  const retry = () => {
    if (listener === client) listener = null;
    client.end().catch(() => {});
    if (running) setTimeout(listen, retryMs).unref();
    retryMs = Math.min(retryMs * 2, 60_000);
  };
  try {
    client.on('error', retry);
    await client.connect();
    client.on('notification', () => wake && wake());
    await client.query(`LISTEN ${jobs.CHANNEL}`);
    listener = client;
    retryMs = 2000;
  } catch (err) {
    logger.warn('jobs.listen_unavailable', { message: err.message }); // igual se sondea la cola cada POLL_MS
    retry();
  }
}

async function loop() {
  let lastHousekeeping = 0;
  while (running) {
    try {
      if (Date.now() - lastHousekeeping > HOUSEKEEPING_MS) {
        lastHousekeeping = Date.now();
        await jobs.housekeeping();
      }
      const job = await jobs.claimNext();
      if (job) {
        current = { job, done: jobs.run(job) };
        await current.done;
        current = null;
        continue; // puede haber más en cola
      }
      if (ON_DEMAND) return;
    } catch (err) {
      logger.error('jobs.loop_failed', { message: err.message });
    }
    await sleep(POLL_MS);
  }
}

// Apagado ordenado (p. ej. un despliegue): el trabajo en curso tiene ~8 s para terminar; si no alcanza, vuelve a
// la cola para que otro trabajador lo tome al instante, en vez de quedar "generándose" hasta la limpieza.
async function stop() {
  if (!running) return;
  running = false;
  if (wake) wake();
  setTimeout(() => process.exit(0), 10_000).unref();
  if (current) {
    const finished = await Promise.race([current.done.then(() => true), new Promise((r) => setTimeout(() => r(false), 8000))]);
    if (!finished && current) {
      await pool.query(`UPDATE jobs SET status = 'queued', error = NULL WHERE id = $1 AND status = 'running'`, [current.job.id]).catch(() => {});
      logger.warn('jobs.requeued_on_shutdown', { id: current.job.id });
    }
  }
  if (listener) await listener.end().catch(() => {});
  await pool.end().catch(() => {});
}

async function start() {
  logger.info('jobs.worker_started', { pid: process.pid });
  if (!ON_DEMAND) await listen();
  await loop();
  if (ON_DEMAND) await pool.end().catch(() => {});
  process.exit(0);
}

process.on('SIGTERM', stop);
process.on('SIGINT', stop);
// Si el proceso que lo lanzó muere (o lo reinicia `node --watch`), este también se cierra
process.on('disconnect', stop);

if (require.main === module) start();

module.exports = { start, stop };
