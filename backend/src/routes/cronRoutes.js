// Tareas diarias cuando no hay un proceso permanente (Vercel Cron llama con "Authorization: Bearer CRON_SECRET").
// Sin CRON_SECRET la ruta no existe. En un servidor propio este trabajo lo hace src/jobs/worker.js.
const crypto = require('crypto');
const express = require('express');
const h = require('../utils/asyncHandler');
const env = require('../config/env');
const { HttpError, notFound } = require('../utils/errors');
const jobs = require('../services/jobService');
const demo = require('../services/demoService');

const router = express.Router();
const digest = (v) => crypto.createHash('sha256').update(String(v)).digest();

router.get('/daily', h(async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) throw notFound('not_found', 'Ruta no encontrada.');
  if (!crypto.timingSafeEqual(digest(req.get('authorization')), digest(`Bearer ${secret}`))) throw new HttpError(401, 'unauthenticated', 'No autenticado.');
  const cleaned = await jobs.housekeeping();
  const history = env.DEMO_MODE ? await demo.refreshHistory() : undefined;
  res.set('Cache-Control', 'no-store').json({ ok: true, ...cleaned, history });
}));

module.exports = router;
