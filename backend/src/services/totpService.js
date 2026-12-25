// Doble factor con código de 6 dígitos (TOTP, RFC 6238): Google Authenticator, Microsoft Authenticator, 1Password…
// Sin dependencias: solo el crypto de Node. El secreto se guarda cifrado y cada código sirve una sola vez.
const crypto = require('crypto');
const env = require('../config/env');

const STEP_S = 30;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const newSecret = () => Array.from(crypto.randomBytes(32), (b) => B32[b & 31]).join('');
function fromBase32(s) {
  let bits = '';
  for (const ch of s) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
}

function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = mac[19] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const same = (a, b) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/** Devuelve el paso de tiempo del código válido, o null. Acepta ±30 s de desfase y rechaza un código ya usado. */
function verify(secret, code, lastStep = null, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 1000 / STEP_S);
  for (const step of [current, current - 1, current + 1]) {
    if (same(codeAt(secret, step), code) && (lastStep === null || step > lastStep)) return step;
  }
  return null;
}

const key = crypto.scryptSync(env.DATA_ENCRYPTION_KEY || env.JWT_SECRET, 'origen-totp', 32);
function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
function open(sealed) {
  const raw = Buffer.from(sealed, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

const hashBackup = (code) => crypto.createHmac('sha256', key).update(code.replace(/[^a-z0-9]/gi, '').toLowerCase()).digest('hex');
const newBackupCodes = () => Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex').replace(/^(.{5})/, '$1-'));

const uri = (secret, account, issuer) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=${STEP_S}`;

module.exports = { newSecret, codeAt, verify, seal, open, hashBackup, newBackupCodes, uri };
