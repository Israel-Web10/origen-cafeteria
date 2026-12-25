require('dotenv').config();
const env = require('./config/env');
const app = require('./app');
const { pool, checkConnection } = require('./config/db');
const logger = require('./utils/logger');

// backlog: conexiones que esperan a ser aceptadas. El valor por defecto (511) se llenaba cuando llegaban
// 1000 conexiones en el mismo instante y algunas eran rechazadas (prueba de carga, fase "saturacion").
// En Linux el tope real lo pone net.core.somaxconn (4096 en kernels recientes).
const server = app.listen({ port: env.PORT, backlog: 4096 }, async () => {
  logger.info('server.started', { port: env.PORT, env: env.NODE_ENV, card_provider: env.CARD_PROVIDER });
  await checkConnection();
});

// Tiempos de espera para no acumular conexiones colgadas
// keepAliveTimeout MAYOR que el de Nginx/Render (60 s): si Node cerrara antes, el proxy podría reutilizar un
// socket que se está cerrando y devolver 502 en un POST (p. ej. al crear un pedido).
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 60_000;

// Apagado ordenado: deja de aceptar conexiones, termina las activas y cierra el pool.
function shutdown(signal) {
  logger.info('server.stopping', { signal });
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => logger.error('unhandled_rejection', { message: err?.message }));

// En desarrollo (`node --watch src/server.js`) este archivo es el punto de entrada: lanza también el
// trabajador de la cola. En producción lo hace src/cluster.js.
if (require.main === module) {
  const stopJobs = require('./jobs/supervisor').startJobWorker();
  process.on('SIGTERM', stopJobs);
  process.on('SIGINT', stopJobs);
}
