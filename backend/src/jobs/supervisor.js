// Lanza el proceso trabajador de la cola (worker.js) y lo reinicia si se cae. JOBS_WORKER decide cuándo corre:
//   (sin definir)  siempre encendido, junto a la API;
//   on-demand      se enciende cuando alguien pide un reporte y se apaga al vaciar la cola. Es para una base que se duerme
//                  sin uso (Neon gratis): el trabajador encendido la consulta cada 2 s y gastaría sus horas del mes;
//   off            no lo lanza: el trabajador corre como servicio aparte (`npm run worker`);
//   inline         no hay proceso aparte: el reporte se genera en la misma petición (Vercel).
const path = require('path');
const { fork } = require('child_process');
const logger = require('../utils/logger');

const enabled = () => !['off', 'inline'].includes(process.env.JOBS_WORKER) && process.env.NODE_ENV !== 'test';
const onDemand = () => process.env.JOBS_WORKER === 'on-demand';

let child = null;
let retry = null; // reinicio programado tras una caída
let again = false; // llegó otro reporte con el proceso encendido: al apagarse se vuelve a mirar la cola
let stopping = false;
const recent = [];

function spawn() {
  retry = null;
  again = false;
  const proc = fork(path.join(__dirname, 'worker.js'), [], { env: { ...process.env, DB_POOL_MAX: process.env.JOBS_DB_POOL_MAX || '3' } });
  child = proc;
  const ended = (code, signal) => {
    if (child !== proc) return;
    child = null;
    if (stopping) return;
    if (onDemand() && code === 0) {
      if (again) spawn();
      return;
    }
    logger.error('jobs.worker_exit', { code, signal });
    // Evita un bucle de reinicios si el fallo es permanente (p. ej. la base no existe)
    const now = Date.now();
    recent.push(now);
    while (recent.length && now - recent[0] > 60_000) recent.shift();
    retry = setTimeout(spawn, recent.length > 5 ? 30_000 : 2_000).unref();
  };
  proc.on('exit', ended);
  proc.on('error', (err) => ended(err.message)); // no se pudo lanzar (p. ej. falta memoria): la API sigue y se reintenta
}

/** Primer arranque. En on-demand también corre una vez: atiende lo que quedó pendiente, limpia lo vencido y se apaga. */
function startJobWorker() {
  if (!enabled()) return () => {};
  spawn();
  return () => {
    stopping = true;
    if (child && child.exitCode === null) child.kill('SIGTERM');
  };
}

/** Hay un reporte en cola. El trabajador siempre encendido se entera por NOTIFY; el de on-demand hay que encenderlo. */
function wakeJobWorker() {
  if (!enabled() || !onDemand() || stopping) return;
  if (child || retry) again = true;
  else spawn();
}

module.exports = { startJobWorker, wakeJobWorker };
