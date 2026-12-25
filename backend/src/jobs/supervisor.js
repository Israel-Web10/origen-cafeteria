// Lanza el proceso trabajador de la cola (worker.js) y lo reinicia si se cae.
// JOBS_WORKER=off lo desactiva: útil si el trabajador corre como servicio aparte (`npm run worker`).
const path = require('path');
const { fork } = require('child_process');
const logger = require('../utils/logger');

function startJobWorker() {
  if (['off', 'inline'].includes(process.env.JOBS_WORKER) || process.env.NODE_ENV === 'test') return () => {};
  let child = null;
  let stopping = false;
  const recent = [];

  const spawn = () => {
    child = fork(path.join(__dirname, 'worker.js'), [], { env: { ...process.env, DB_POOL_MAX: process.env.JOBS_DB_POOL_MAX || '3' } });
    child.on('exit', (code, signal) => {
      if (stopping) return;
      logger.error('jobs.worker_exit', { code, signal });
      // Evita un bucle de reinicios si el fallo es permanente (p. ej. la base no existe)
      const now = Date.now();
      recent.push(now);
      while (recent.length && now - recent[0] > 60_000) recent.shift();
      setTimeout(spawn, recent.length > 5 ? 30_000 : 2_000).unref();
    });
  };
  spawn();

  return () => {
    stopping = true;
    if (child && child.exitCode === null) child.kill('SIGTERM');
  };
}

module.exports = { startJobWorker };
