const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { one } = require('../config/db');

const STAFF = ['manager', 'admin'];

function signToken(user, { demo = false } = {}) {
  return jwt.sign(
    { sub: user.id, role: user.role, tv: user.token_version, ...(demo ? { dm: true } : {}) },
    env.JWT_SECRET,
    { expiresIn: demo ? '2h' : env.JWT_EXPIRES_IN, algorithm: 'HS256' }
  );
}

// Una sesión de demostración (DEMO_MODE) solo puede mirar. Lo único que puede "escribir" es pedir un
// reporte, que no cambia datos del negocio.
const DEMO_WRITES = [/^\/api(?:\/v1)?\/reports\/jobs\/?$/];
function demoBlocked(req, user) {
  if (!user || !user.demo || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return false;
  const path = req.originalUrl.split('?')[0];
  return !(req.method === 'POST' && DEMO_WRITES.some((re) => re.test(path)));
}
const demoError = { error: 'Estás en la demostración: puedes mirar todo, pero los cambios están desactivados.', code: 'demo_read_only' };

/**
 * Verifica el token y comprueba contra la BD que el usuario siga activo, con
 * el mismo rol y la misma `token_version` (permite revocar sesiones al cambiar
 * contraseña, desactivar la cuenta o cambiar el rol).
 */
async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return undefined; // token presente pero inválido/expirado
  }
  const user = await one(
    'SELECT id, name, email, role, active, token_version, preferred_locale FROM users WHERE id = $1',
    [payload.sub]
  );
  if (!user || !user.active || user.token_version !== payload.tv) return undefined;
  // Un token de demostración deja de valer si se apaga DEMO_MODE
  if (payload.dm && !env.DEMO_MODE) return undefined;
  return { id: user.id, role: user.role, email: user.email, name: user.name, locale: user.preferred_locale, demo: Boolean(payload.dm) };
}

function requireAuth(req, res, next) {
  resolveUser(req)
    .then((user) => {
      if (!user) {
        return res.status(401).json({
          error: user === null ? 'No autenticado.' : 'Sesión inválida o expirada.',
          code: user === null ? 'unauthenticated' : 'session_expired',
        });
      }
      if (demoBlocked(req, user)) return res.status(403).json(demoError);
      req.user = user;
      next();
    })
    .catch(next);
}

function optionalAuth(req, res, next) {
  resolveUser(req)
    .then((user) => {
      if (demoBlocked(req, user)) return res.status(403).json(demoError);
      req.user = user || null;
      next();
    })
    .catch(next);
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'No autenticado.', code: 'unauthenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permisos para esta acción.', code: 'forbidden' });
    }
    next();
  };
}

const requireStaff = [requireAuth, requireRole(...STAFF)];
const requireAdmin = [requireAuth, requireRole('admin')];

const isStaff = (user) => Boolean(user && STAFF.includes(user.role));

module.exports = { signToken, requireAuth, optionalAuth, requireRole, requireStaff, requireAdmin, isStaff, STAFF };
