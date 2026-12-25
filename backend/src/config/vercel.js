// Valores por defecto cuando la API corre en Vercel (se pueden cambiar con variables del proyecto).
// Allí no hay disco ni procesos permanentes: los archivos van a la base y los reportes se generan en la misma petición.
const defaults = {
  NODE_ENV: 'production',
  TRUST_PROXY: '1',      // Vercel escribe la IP real del cliente en X-Forwarded-For
  DB_SSL: 'require',
  DB_POOL_MAX: '3',      // cada función abre pocas conexiones; Neon las reparte
  STORAGE_DRIVER: 'db',
  JOBS_WORKER: 'inline',
};
for (const [key, value] of Object.entries(defaults)) if (!process.env[key]) process.env[key] = value;
