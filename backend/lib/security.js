'use strict';

/**
 * ROYAL — Biblioteca de segurança
 * Itens: 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 20, 22, 26, 27, 28, 29, 30, 45, 46
 */
const crypto = require('node:crypto');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { authenticator } = require('otplib');
const { z } = require('zod');

const cfg = {
  jwtSecret: process.env.JWT_SECRET || '',
  csrfSecret: process.env.CSRF_SECRET || '',
  accessTtl: process.env.JWT_ACCESS_TTL || '15m',
  refreshDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 7),
  resetMinutes: Number(process.env.RESET_TOKEN_TTL_MINUTES || 15),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'strict',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  maxAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS || 5),
  lockMinutes: Number(process.env.LOGIN_LOCK_MINUTES || 15)
};

function assertSecrets() {
  for (const [name, value] of Object.entries({ JWT_SECRET: cfg.jwtSecret, CSRF_SECRET: cfg.csrfSecret })) {
    if (!value || value.length < 32) throw new Error(`${name} deve ter pelo menos 32 caracteres aleatórios`);
  }
}

/* ---------------------------------------------------------
   6 — Senhas: Argon2id
--------------------------------------------------------- */
const dummyHashPromise = argon2.hash(crypto.randomBytes(48).toString('hex'), {
  type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4
});

function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
}

/** Verifica sempre contra um hash (real ou dummy) para evitar enumeração por timing. */
async function verifyPassword(hash, password) {
  try {
    return await argon2.verify(hash || (await dummyHashPromise), password);
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------
   7 — 2FA (TOTP)
--------------------------------------------------------- */
function newTotpSecret() { return authenticator.generateSecret(); }
function otpauthUri(email, secret) { return authenticator.keyuri(email, 'Royal', secret); }
function verifyTotp(secret, token) {
  if (!secret || !/^\d{6}$/.test(String(token || ''))) return false;
  try { return authenticator.verify({ token: String(token), secret }); } catch { return false; }
}

/* ---------------------------------------------------------
   26 — Tokens de sessão (access curto + refresh com rotação)
--------------------------------------------------------- */
const JWT_CLAIMS = { issuer: 'royal', audience: 'royal-api' };
const JWT_VERIFY_OPTS = { ...JWT_CLAIMS, algorithms: ['HS256'] };

function signAccess(user) {
  return jwt.sign({ sub: user.id, role: user.role, type: 'access' }, cfg.jwtSecret, { ...JWT_CLAIMS, expiresIn: cfg.accessTtl });
}
function signRefresh(user) {
  return jwt.sign({ sub: user.id, type: 'refresh', jti: crypto.randomUUID() }, cfg.jwtSecret, { ...JWT_CLAIMS, expiresIn: `${cfg.refreshDays}d` });
}
function verifyToken(token, expectedType) {
  const payload = jwt.verify(token, cfg.jwtSecret, JWT_VERIFY_OPTS);
  if (payload.type !== expectedType) throw new Error('TOKEN_TYPE_INVALID');
  return payload;
}
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }

/* ---------------------------------------------------------
   5 — CSRF (double-submit com cookie legível + header)
--------------------------------------------------------- */
function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function csrfToken(sessionId) {
  return crypto.createHmac('sha256', cfg.csrfSecret).update(String(sessionId)).digest('hex');
}

function sessionMiddleware(req, res, next) {
  let sid = req.signedCookies && req.signedCookies.sid;
  if (!sid) {
    sid = crypto.randomUUID();
    res.cookie('sid', sid, {
      httpOnly: true, secure: cfg.cookieSecure, sameSite: cfg.cookieSameSite,
      domain: cfg.cookieDomain, path: '/', signed: true, maxAge: 7 * 24 * 3600 * 1000
    });
  }
  req.sessionId = sid;
  next();
}

function issueCsrfCookie(req, res) {
  const token = csrfToken(req.sessionId);
  res.cookie('csrf_token', token, {
    httpOnly: false, secure: cfg.cookieSecure, sameSite: cfg.cookieSameSite,
    domain: cfg.cookieDomain, path: '/', maxAge: 7 * 24 * 3600 * 1000
  });
  return token;
}

function csrfMiddleware(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cookie = req.cookies && req.cookies.csrf_token;
  const header = req.get('x-csrf-token');
  if (!cookie || !header || !safeEqual(cookie, header)) return res.status(403).json({ error: 'CSRF_INVALID' });
  return next();
}

/* ---------------------------------------------------------
   8 / 9 — Limite de tentativas e brute force
   Observação: em produção, trocar este Map por Redis compartilhado.
--------------------------------------------------------- */
const attempts = new Map();
const LOCK_MS = cfg.lockMinutes * 60 * 1000;

function loginStatus(key) {
  const rec = attempts.get(key);
  if (!rec) return { ok: true };
  if (rec.lockedUntil && rec.lockedUntil <= Date.now()) { attempts.delete(key); return { ok: true }; }
  if (rec.count >= cfg.maxAttempts) {
    return { ok: false, retryAfter: Math.ceil((rec.lockedUntil - Date.now()) / 1000) };
  }
  return { ok: true };
}
function loginFail(key) {
  const rec = attempts.get(key) || { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= cfg.maxAttempts) rec.lockedUntil = Date.now() + LOCK_MS;
  attempts.set(key, rec);
  return { locked: rec.count >= cfg.maxAttempts, retryAfter: Math.ceil((rec.lockedUntil - Date.now()) / 1000) };
}
function loginSuccess(key) { attempts.delete(key); }

/* ---------------------------------------------------------
   28 — Webhooks autenticados (HMAC SHA-256)
--------------------------------------------------------- */
function verifyHmac(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(signature, expected);
}

/* ---------------------------------------------------------
   30 — Pedidos duplicados (idempotência)
--------------------------------------------------------- */
const idemStore = new Map();
const IDEM_TTL = 24 * 3600 * 1000;

function withIdempotency(key, fn) {
  if (!key || String(key).length > 200) return { error: 'IDEMPOTENCY_KEY_REQUIRED' };
  const cached = idemStore.get(key);
  if (cached && cached.expires > Date.now()) return { value: cached.value, cached: true };
  if (idemStore.size > 5000) {
    for (const [k, v] of idemStore) if (v.expires <= Date.now()) idemStore.delete(k);
  }
  const value = fn();
  idemStore.set(key, { value, expires: Date.now() + IDEM_TTL });
  return { value, cached: false };
}

/* ---------------------------------------------------------
   11 — Validação de entrada (backend é a única fonte da verdade)
--------------------------------------------------------- */
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12).max(128);

const schemas = {
  register: z.object({ name: z.string().trim().min(2).max(80), email, password }).strict(),
  login: z.object({ email, password: z.string().min(1).max(128), totp: z.string().regex(/^\d{6}$/).optional() }).strict(),
  totp: z.object({ token: z.string().regex(/^\d{6}$/) }).strict(),
  forgot: z.object({ email }).strict(),
  reset: z.object({ token: z.string().min(20).max(200), password }).strict(),
  listProducts: z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) }).strict(),
  createOrder: z.object({ items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(10) })).min(1).max(20), paymentMethod: z.enum(['pix', 'card']) }).strict(),
  webhook: z.object({
    id: z.string().uuid(),
    type: z.enum(['payment.approved', 'payment.refunded']),
    orderId: z.number().int().positive(),
    amount: z.number().int().nonnegative()
  }).strict()
};

function validate(schemaName, data) {
  const result = schemas[schemaName].safeParse(data);
  if (!result.success) {
    const err = new Error('Dados inválidos');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    err.details = result.error.flatten().fieldErrors;
    throw err;
  }
  return result.data;
}

/* ---------------------------------------------------------
   13 / 25 — Autorização
--------------------------------------------------------- */
function requireAuth(req, res, next) {
  const raw = req.cookies && req.cookies.access_token;
  const header = req.get('authorization') || '';
  const token = raw || header.replace(/^Bearer\s+/i, '');
  try {
    const payload = verifyToken(token, 'access');
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
}
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) return res.status(403).json({ error: 'FORBIDDEN' });
    return next();
  };
}

/* ---------------------------------------------------------
   22 — Tratamento seguro de erros (sem stack traces ao cliente)
--------------------------------------------------------- */
function safeError(err, req, res, next, logger) {
  const status = Number(err.status) || 500;
  if (status >= 500) {
    logger.error({ err, path: req.originalUrl, method: req.method, ip: req.ip });
  }
  res.status(status).json({
    error: status >= 500 ? 'INTERNAL_ERROR' : (err.code || 'BAD_REQUEST'),
    ...(err.details ? { details: err.details } : {}),
    ...(err.retryAfter ? { retryAfter: err.retryAfter } : {})
  });
}

/* ---------------------------------------------------------
   20 — Auditoria
--------------------------------------------------------- */
function audit(db, req, action, meta = {}) {
  try {
    db.prepare('INSERT INTO audit_logs (actor_id, action, ip, user_agent, meta) VALUES (?, ?, ?, ?, ?)')
      .run(req.user ? req.user.id : null, action, req.ip || null, String(req.get('user-agent') || '').slice(0, 300), JSON.stringify(meta));
  } catch { /* auditoria nunca deve quebrar a requisição */ }
}

module.exports = {
  cfg, assertSecrets,
  hashPassword, verifyPassword,
  newTotpSecret, otpauthUri, verifyTotp,
  signAccess, signRefresh, verifyToken, hashToken,
  safeEqual, sessionMiddleware, issueCsrfCookie, csrfToken, csrfMiddleware,
  loginStatus, loginFail, loginSuccess,
  verifyHmac, withIdempotency,
  validate, schemas,
  requireAuth, requireRole,
  safeError, audit
};
