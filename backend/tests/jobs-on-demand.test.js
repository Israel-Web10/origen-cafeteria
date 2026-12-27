// JOBS_WORKER=on-demand: el trabajador de los reportes se enciende al pedir uno, vacía la cola y se apaga.
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');

// Se anota cada proceso que lanza el supervisor (hay que hacerlo antes de cargarlo)
const started = [];
const realFork = childProcess.fork;
childProcess.fork = (...args) => {
  const proc = realFork(...args);
  started.push(new Promise((resolve) => { proc.on('exit', resolve); }));
  return proc;
};

const request = require('supertest');
const { pool, resetDatabase, createUser } = require('./helpers');
const app = require('../src/app');
const { startJobWorker } = require('../src/jobs/supervisor');

let auth;
const ask = (type, format = 'xlsx') => request(app).post('/api/v1/reports/jobs').set(auth).send({ type, format, params: { period: 'daily' } });
const statuses = async () => (await pool.query('SELECT status FROM jobs ORDER BY id')).rows.map((r) => r.status);

/** Espera a que se apague el último proceso encendido (al apagarse puede encender otro) y devuelve sus códigos de salida. */
async function untilOff() {
  let codes = [];
  while (codes.length < started.length) {
    codes = await Promise.all(started);
    await new Promise((resolve) => { setTimeout(resolve, 50); });
  }
  return codes;
}

test.before(async () => {
  await resetDatabase();
  const manager = await createUser('manager', 'reportes@test.local');
  const res = await request(app).post('/api/v1/auth/login').send({ email: manager.email, password: manager.password });
  auth = { Authorization: `Bearer ${res.body.token}` };
  // En las pruebas el supervisor no lanza nada: aquí sí hace falta
  process.env.NODE_ENV = 'development';
  process.env.JOBS_WORKER = 'on-demand';
});
test.beforeEach(() => { started.length = 0; });
test.after(() => pool.end());

test('sin reportes pendientes, el trabajador corre una vez al arrancar la API y se apaga', async () => {
  startJobWorker();
  assert.deepEqual(await untilOff(), [0]);
});

test('se enciende al pedir un reporte, responde al instante y no deja nada pendiente', async () => {
  const first = await ask('sales');
  assert.equal(first.status, 202);
  assert.equal(first.body.job.status, 'queued');
  // Con el proceso ya encendido llegan otros dos: ninguno se queda en la cola
  assert.equal((await ask('orders')).status, 202);
  await Promise.race(started);
  assert.equal((await ask('products')).status, 202);
  const codes = await untilOff();
  assert.ok(codes.length >= 2 && codes.every((code) => code === 0), `códigos de salida: ${codes}`);
  assert.deepEqual(await statuses(), ['done', 'done', 'done']);
  const file = await request(app).get(`/api/v1/reports/jobs/${first.body.job.id}/download`).set(auth);
  assert.equal(file.status, 200);
});

test('un reporte que quedó a medias se retoma al volver a pedirlo', async () => {
  await pool.query('TRUNCATE jobs');
  const { body } = await ask('categories');
  await untilOff();
  await pool.query("UPDATE jobs SET status = 'running', started_at = now() - interval '11 minutes', finished_at = NULL WHERE id = $1", [body.job.id]);
  started.length = 0;
  const res = await ask('categories');
  assert.equal(res.body.reused, true);
  await untilOff();
  assert.deepEqual(await statuses(), ['done']);
});
