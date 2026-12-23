const express = require('express');
const h = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const limits = require('../middleware/rateLimits');
const s = require('../validation/schemas');
const users = require('../services/userService');
const env = require('../config/env');
const { notFound } = require('../utils/errors');

const router = express.Router();

router.post('/register', limits.register, validate({ body: s.register }), h(async (req, res) => {
  res.status(201).json(await users.register(req.body));
}));

router.post('/login', limits.auth, limits.authFailures, validate({ body: s.login }), h(async (req, res) => {
  res.json(await users.login(req.body, req.ip));
}));

router.get('/me', requireAuth, h(async (req, res) => {
  const user = await users.getById(req.user.id);
  res.json({ user: req.user.demo ? { ...user, demo: true } : user });
}));

// Vista previa pública (DEMO_MODE): entrar al panel como gerente de SOLO LECTURA, sin contraseña
router.get('/demo', (req, res) => {
  res.json({ enabled: env.DEMO_MODE });
});
router.post('/demo', limits.auth, h(async (req, res) => {
  if (!env.DEMO_MODE) throw notFound('demo_disabled', 'La demostración no está activa.');
  res.json(await users.demoLogin());
}));

router.put('/me', requireAuth, validate({ body: s.profile }), h(async (req, res) => {
  res.json({ user: await users.updateProfile(req.user.id, req.body) });
}));

router.put('/me/password', requireAuth, limits.auth, limits.authFailures, validate({ body: s.changePassword }), h(async (req, res) => {
  res.json(await users.changePassword(req.user.id, req.body, req));
}));

// Doble factor (código de 6 dígitos en el teléfono)
router.post('/me/2fa/start', requireAuth, limits.auth, h(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await users.totpStart(req.user.id));
}));
router.post('/me/2fa/enable', requireAuth, limits.auth, limits.authFailures, validate({ body: s.totpEnable }), h(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await users.totpEnable(req.user.id, req.body, req));
}));
router.post('/me/2fa/disable', requireAuth, limits.auth, limits.authFailures, validate({ body: s.deleteAccount }), h(async (req, res) => {
  await users.totpDisable(req.user.id, req.body, req);
  res.json({ success: true });
}));

router.post('/logout-all', requireAuth, h(async (req, res) => {
  await users.logoutAll(req.user.id, req);
  res.json({ success: true });
}));

// Derecho de acceso: descarga de los datos personales propios
router.get('/me/export', requireAuth, h(async (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="mis-datos-origen.json"');
  res.json(await users.exportData(req.user.id));
}));

// Derecho de supresión: elimina (anonimiza) la cuenta propia
router.delete('/me', requireAuth, limits.auth, limits.authFailures, validate({ body: s.deleteAccount }), h(async (req, res) => {
  await users.deleteAccount(req.user.id, req.body, req);
  res.json({ success: true });
}));

module.exports = router;
