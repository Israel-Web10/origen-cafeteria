// Configuración validada al arrancar. Si falta algo obligatorio el proceso
// se detiene con un mensaje claro en vez de fallar a mitad de una petición.
const path = require('path');
const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // Lista separada por comas de orígenes permitidos (CORS). Obligatoria en producción.
  // En Render, si no se indica, es la dirección pública del propio servicio (RENDER_EXTERNAL_URL): así la vista
  // previa funciona sin saber de antemano qué subdominio le toca.
  // En Vercel, si no se indica, es el dominio de producción del proyecto.
  CLIENT_URL: z.string().default(process.env.RENDER_EXTERNAL_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173')),
  // Si la API está detrás de un proxy (Nginx, Render, Railway...) indica cuántos saltos confiar.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  DATABASE_URL: z.string().optional(),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USER: z.string().default('origen_app'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('origen_cafeteria'),
  DB_SSL: z.enum(['disable', 'require', 'verify-full']).default('disable'),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres aleatorios.'),
  // Duración de la sesión: número + s/m/h/d (máximo 30 días). Un valor inválido rompía cada login con 500.
  JWT_EXPIRES_IN: z.string().regex(/^\d{1,4}[smhd]$/, 'JWT_EXPIRES_IN debe ser como 12h, 30m o 7d.').default('12h')
    .refine((v) => { const n = parseInt(v, 10); const unit = { s: 1, m: 60, h: 3600, d: 86400 }[v.slice(-1)]; return n * unit <= 30 * 86400; },
      'JWT_EXPIRES_IN no puede superar 30 días.'),

  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(20).default(5),
  PUBLIC_API_URL: z.string().optional(),
  // Ruta a frontend/dist: la API sirve también la web (vista previa en un solo servicio)
  SERVE_FRONTEND: z.string().optional(),

  // Escalabilidad: micro-caché de lecturas públicas (0 = desactivada) y límite general por IP.
  // En pruebas la caché se desactiva por defecto para que cada lectura vea el estado recién escrito.
  PUBLIC_CACHE_TTL_MS: z.coerce.number().int().min(0).max(300000).default(process.env.NODE_ENV === 'test' ? 0 : 10000),
  // Por IP: todos los clientes del Wi-Fi del local comparten una (ver middleware/rateLimits.js)
  RATE_LIMIT_GENERAL_PER_MIN: z.coerce.number().int().positive().default(1200),
  RATE_LIMIT_ORDERS_PER_IP: z.coerce.number().int().positive().default(60),
  // Procesos de Node (src/cluster.js). Cada uno abre hasta DB_POOL_MAX conexiones a PostgreSQL.
  WEB_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(1),

  REPORT_MAX_ROWS: z.coerce.number().int().positive().default(50000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Vista previa pública: el login ofrece "Entrar como gerente (demostración)" y esa sesión es de SOLO LECTURA
  // (el servidor rechaza cualquier cambio). Nunca en la instalación real del negocio.
  DEMO_MODE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),

  // Pagos con tarjeta: none = apagado, test = simulador (prohibido en producción), stripe = Stripe Checkout.
  // Con Stripe la tarjeta se escribe en la página de Stripe: sus números nunca pasan por este servidor.
  CARD_PROVIDER: z.enum(['none', 'test', 'stripe']).default('none'),
  STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk)_(test|live)_\w+$/, 'debe empezar con sk_test_, sk_live_, rk_test_ o rk_live_').optional(),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),

  // Clave para cifrar el secreto del doble factor. Si falta se deriva de JWT_SECRET.
  DATA_ENCRYPTION_KEY: z.string().min(32).optional(),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    console.error(`[config] Variables de entorno inválidas:\n${issues}\nRevisa backend/.env (usa .env.example como guía).`);
    process.exit(1);
  }
  const env = parsed.data;
  const fail = (msg) => { console.error(`[config] ${msg}`); process.exit(1); };
  if (env.CARD_PROVIDER === 'stripe' && !(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET)) {
    fail('CARD_PROVIDER=stripe necesita STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET.');
  }

  // Orígenes permitidos (CORS) normalizados: "https://www.dominio.com/" y "https://www.dominio.com" son el mismo
  env.corsOrigins = env.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    try { return new URL(s).origin; } catch { return fail(`CLIENT_URL contiene un valor que no es una URL: "${s}".`); }
  });

  if (env.NODE_ENV === 'production') {
    for (const origin of env.corsOrigins) {
      const { protocol, hostname } = new URL(origin);
      if (protocol !== 'https:') fail(`En producción CLIENT_URL debe usar https:// (${origin}).`);
      if (['localhost', '127.0.0.1', '::1'].includes(hostname)) fail('En producción CLIENT_URL debe ser el dominio real, no localhost.');
      if (hostname.includes('tu-dominio')) fail('CLIENT_URL todavía tiene el dominio de ejemplo (tu-dominio).');
    }
    if (env.CARD_PROVIDER === 'test' && !env.DEMO_MODE) fail('CARD_PROVIDER=test no está permitido en producción (solo en la vista previa con DEMO_MODE).');
    if (env.CARD_PROVIDER === 'stripe' && /_test_/.test(env.STRIPE_SECRET_KEY || '') && !env.DEMO_MODE) {
      fail('STRIPE_SECRET_KEY es de pruebas: en producción usa la clave en vivo (sk_live_) o DEMO_MODE=true.');
    }
    // Detrás de Nginx, Render o Cloudflare: sin TRUST_PROXY todos los clientes parecen la misma IP y los
    // límites por IP bloquearían a todos a la vez.
    if (env.TRUST_PROXY < 1) fail('En producción TRUST_PROXY debe ser 1 o más (la API siempre va detrás de un proxy).');
    // Una base en otra máquina sin cifrado expone contraseñas y datos de clientes en la red
    const dbHost = (() => { try { return env.DATABASE_URL ? new URL(env.DATABASE_URL).hostname : env.DB_HOST; } catch { return env.DB_HOST; } })();
    const internal = ['localhost', '127.0.0.1', '::1'].includes(dbHost) || !dbHost.includes('.'); // p. ej. "db" en Docker o la red interna de Render
    if (!internal && env.DB_SSL === 'disable') fail(`La base (${dbHost}) está en otra máquina: usa DB_SSL=require o verify-full.`);
    // Render y otras plataformas borran el disco en cada despliegue: los archivos subidos se perderían
    // (La vista previa pública, con datos de ejemplo, puede aceptar perderlos: ALLOW_EPHEMERAL_STORAGE=true.)
    if (process.env.RENDER && !['s3', 'db'].includes(process.env.STORAGE_DRIVER) && process.env.ALLOW_EPHEMERAL_STORAGE !== 'true') {
      fail('En Render usa STORAGE_DRIVER=s3 o db (el disco se borra en cada despliegue).');
    }
    if (env.DEMO_MODE) console.warn('[config] DEMO_MODE activo: solo para la vista previa pública, nunca para el negocio real.');
  }
  env.uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);
  return env;
}

module.exports = load();
