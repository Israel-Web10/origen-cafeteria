const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// Límites en memoria. Con varias instancias o procesos (WEB_CONCURRENCY), cada uno cuenta por separado;
// el tope global lo pone Nginx (limit_req), que ve todo el tráfico.
//
// Una IP pública NO es una persona: todos los clientes conectados al Wi-Fi del local salen por la misma IP,
// y muchas redes móviles la comparten (CGNAT). La prueba de carga lo comprobó
// (npm run test:load, fase "wifi"): con 25 clientes pidiendo desde las mesas, los límites anteriores, solo
// por IP, bloqueaban casi la mitad de las peticiones y 22 de cada 28 pedidos. Por eso:
//  - el presupuesto por IP alcanza para un local lleno;
//  - lo que debe frenarse por persona se cuenta por persona (IP + teléfono, IP + número de pedido);
//  - los intentos de adivinar (contraseñas, 4 dígitos del teléfono) cuentan solo los FALLOS, con un tope bajo.
const MIN = 60_000;
const make = (windowMs, limit, code, message, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test' && !process.env.TEST_RATE_LIMITS,
    message: { error: message, code },
    ...extra,
  });
const digits = (v) => String(v ?? '').replace(/\D/g, '').slice(-12);
const TOO_MANY = 'Demasiadas solicitudes. Espera un momento.';
const AUTH = 'Demasiados intentos. Espera unos minutos.';
const ORDERS = 'Demasiados pedidos en poco tiempo. Espera unos minutos.';
const TRACKING = 'Demasiadas consultas de seguimiento. Espera unos minutos.';

module.exports = {
  general: make(MIN, env.RATE_LIMIT_GENERAL_PER_MIN, 'rate_limited', TOO_MANY),

  // Cuentas. Cada intento cuesta ~0,25 s de CPU (bcrypt): tope por IP para todos los intentos y tope bajo
  // para los FALLIDOS (adivinar contraseñas). Además, la cuenta se bloquea tras 5 fallos (userService).
  auth: make(15 * MIN, 100, 'rate_limited_auth', AUTH),
  authFailures: make(15 * MIN, 20, 'rate_limited_auth', AUTH, { skipSuccessfulRequests: true }),
  register: make(15 * MIN, 30, 'rate_limited_auth', AUTH),

  // Pedidos: 10 por cliente (IP + teléfono) y un tope por IP que alcanza para un local lleno
  orders: make(10 * MIN, 10, 'rate_limited_orders', ORDERS, {
    keyGenerator: (req) => `${req.ip}|${digits(req.body?.customerPhone)}`,
  }),
  ordersPerIp: make(10 * MIN, env.RATE_LIMIT_ORDERS_PER_IP, 'rate_limited_orders', ORDERS),

  // Seguimiento: la página del pedido consulta el estado cada 20 s (~30 veces en 10 min por cliente).
  // 2000 por IP ≈ 60 clientes esperando a la vez en el mismo Wi-Fi (cada consulta es una lectura por índice).
  // Los números o dígitos incorrectos (404/400) cuentan aparte, con un tope bajo, para que adivinar siga siendo inviable.
  tracking: make(10 * MIN, 2000, 'rate_limited_tracking', TRACKING),
  trackingFailures: make(10 * MIN, 30, 'rate_limited_tracking', TRACKING, { skipSuccessfulRequests: true }),

  // Cotización del carrito (cada cambio de cantidad) y registro de la elección de cookies
  quote: make(10 * MIN, 300, 'rate_limited', TOO_MANY),
  consent: make(10 * MIN, 120, 'rate_limited', TOO_MANY),

  // Chat: 40 mensajes por persona (IP + conversación) y un tope por IP; el buzón admite pocos envíos seguidos
  chat: make(10 * MIN, 40, 'rate_limited', TOO_MANY, { keyGenerator: (req) => `${req.ip}|${String(req.body?.token || '').slice(0, 40)}` }),
  chatPerIp: make(10 * MIN, 300, 'rate_limited', TOO_MANY),
  chatSync: make(10 * MIN, 1500, 'rate_limited', TOO_MANY),
  feedback: make(60 * MIN, 8, 'rate_limited', TOO_MANY),

  uploads: make(10 * MIN, 30, 'rate_limited_uploads', 'Demasiadas subidas de archivos. Espera unos minutos.'),
  // Comprobante del cliente: 10 por pedido (IP + pedido) y un tope por IP que alcanza para un local lleno
  proofs: make(10 * MIN, 10, 'rate_limited_uploads', 'Demasiados envíos de comprobante. Espera unos minutos.', {
    keyGenerator: (req) => `${req.ip}|${req.params.orderId}`,
  }),
  proofsPerIp: make(10 * MIN, 150, 'rate_limited_uploads', 'Demasiados envíos de comprobante. Espera unos minutos.'),
  reports: make(MIN, 10, 'rate_limited_reports', 'Demasiados reportes seguidos. Espera un minuto.'),
};
