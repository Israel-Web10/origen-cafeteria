// Chat con traspaso a una persona, buzón de sugerencias y avisos del panel.
// El token de la conversación viaja en el cuerpo (nunca en la dirección, que queda en los registros).
const express = require('express');
const h = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { optionalAuth, requireStaff } = require('../middleware/auth');
const limits = require('../middleware/rateLimits');
const s = require('../validation/schemas');
const chats = require('../services/chatService');
const mailbox = require('../services/feedbackService');
const push = require('../services/pushService');

const chat = express.Router();
const feedback = express.Router();
const staff = express.Router();
for (const r of [chat, feedback, staff]) r.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

// ---------- Público ----------
chat.post('/messages', limits.chatPerIp, limits.chat, optionalAuth, validate({ body: s.chatSend }), h(async (req, res) => {
  res.json(await chats.send(req.body, req.user));
}));
chat.post('/human', limits.chatPerIp, limits.chat, optionalAuth, validate({ body: s.chatHuman }), h(async (req, res) => {
  res.json(await chats.askHuman(req.body, req.user));
}));
chat.post('/sync', limits.chatSync, validate({ body: s.chatSync }), h(async (req, res) => {
  res.json(await chats.sync(req.body));
}));

feedback.post('/', limits.feedback, optionalAuth, validate({ body: s.feedbackCreate }), h(async (req, res) => {
  res.status(201).json(await mailbox.create(req.body, req.user));
}));

// ---------- Personal ----------
chat.get('/', requireStaff, validate({ query: s.chatList }), h(async (req, res) => {
  res.json(await chats.list(req.query, req.user));
}));
chat.get('/:id', requireStaff, validate({ params: s.idParam, query: s.chatOpen }), h(async (req, res) => {
  res.json(await chats.open(req.params.id, req.query, req.user));
}));
chat.post('/:id/reply', requireStaff, validate({ params: s.idParam, body: s.chatReply }), h(async (req, res) => {
  res.status(201).json({ message: await chats.staffReply(req.params.id, req.body.message, req) });
}));
chat.put('/:id/status', requireStaff, validate({ params: s.idParam, body: s.chatStatus }), h(async (req, res) => {
  res.json({ chat: await chats.setStatus(req.params.id, req.body.status, req) });
}));

feedback.get('/', requireStaff, validate({ query: s.feedbackList }), h(async (req, res) => {
  res.json(await mailbox.list(req.query, req.user));
}));
feedback.put('/:id', requireStaff, validate({ params: s.idParam, body: s.feedbackUpdate }), h(async (req, res) => {
  res.json({ feedback: await mailbox.update(req.params.id, req.body, req) });
}));

// Pendientes para las insignias del menú y la campana del panel
staff.get('/pending', requireStaff, h(async (req, res) => {
  res.json({ pending: await mailbox.pending() });
}));
staff.get('/push', requireStaff, h(async (req, res) => {
  res.json({ publicKey: await push.publicKey() });
}));
staff.post('/push', requireStaff, validate({ body: s.pushSubscribe }), h(async (req, res) => {
  await push.subscribe(req.body, req.user);
  res.status(201).json({ success: true });
}));
staff.post('/push/remove', requireStaff, validate({ body: s.pushUnsubscribe }), h(async (req, res) => {
  await push.unsubscribe(req.body.endpoint, req.user);
  res.json({ success: true });
}));

module.exports = { chat, feedback, staff };
