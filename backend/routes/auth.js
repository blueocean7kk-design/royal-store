'use strict';

/**
 * ROYAL — Autenticação
 * Itens: 6, 7, 8, 9, 10, 11, 13, 20, 26, 27, 29
 */
const express = require('express');
const crypto = require('node:crypto');
const { db } = require('../lib/db');
const S = require('../lib/security');

const router = express.Router();

const baseCookie = {
  httpOnly: true,
  secure: S.cfg.cookieSecure,
  sameSite: S.cfg.cookieSameSite,
  domain: S.cfg.cookieDomain,
  path: '/'
};

function issueTokens(req, res, user) {
  const access = S.signAccess(user);
  const refresh = S.signRefresh(user);
  res.cookie('access_token', access, { ...baseCookie, maxAge: 15 * 60 * 1000 });
  res.cookie('refresh_token', refresh, { ...baseCookie, maxAge: S.cfg.refreshDays * 86400000 });
  db.prepare('INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .run(crypto.randomUUID(), user.id, S.hashToken(refresh), Date.now() + S.cfg.refreshDays * 86400000);
  return { accessToken: access, csrfToken: S.issueCsrfCookie(req, res) };
}

function clearAuthCookies(res) {
  const opts = { ...baseCookie };
  res.clearCookie('access_token', opts);
  res.clearCookie('refresh_token', opts);
  res.clearCookie('csrf_token', { ...opts, httpOnly: false });
}

/* Token CSRF: o cliente busca aqui e envia no header X-CSRF-Token. */
router.get('/csrf', (req, res) => {
  const csrfToken = S.issueCsrfCookie(req, res);
  return res.json({ csrfToken });
});

/* Cadastro — resposta genérica para não revelar se o e-mail já existe. */
router.post('/register', async (req, res, next) => {
  try {
    const data = S.validate('register', req.body);
    const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(data.email);
    if (!exists) {
      const hash = await S.hashPassword(data.password);
      db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
        .run(data.name, data.email, hash, 'customer');
      S.audit(db, req, 'user.register', { email: data.email });
    }
    return res.status(202).json({ ok: true, message: 'Se o e-mail estiver disponível, a conta foi criada.' });
  } catch (err) { return next(err); }
});

/* Login — limitador + hash dummy + 2FA opcional. */
router.post('/login', async (req, res, next) => {
  try {
    const data = S.validate('login', req.body);
    const key = `${req.ip}:${data.email}`;
    const status = S.loginStatus(key);
    if (!status.ok) {
      S.audit(db, req, 'login.blocked', { email: data.email });
      const err = new Error('Muitas tentativas');
      err.status = 429; err.code = 'TOO_MANY_ATTEMPTS'; err.retryAfter = status.retryAfter;
      throw err;
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);
    const valid = await S.verifyPassword(user && user.password_hash, data.password);

    if (!valid || (user && user.totp_enabled && !S.verifyTotp(user.totp_secret, data.totp))) {
      const fail = S.loginFail(key);
      S.audit(db, req, 'login.failed', { email: data.email, locked: fail.locked });
      const err = new Error('Credenciais inválidas');
      err.status = 401; err.code = 'INVALID_CREDENTIALS';
      if (fail.locked) err.retryAfter = fail.retryAfter;
      throw err;
    }

    S.loginSuccess(key);
    const tokens = issueTokens(req, res, user);
    S.audit(db, req, 'login.success', { userId: user.id });
    return res.json({ ok: true, user: { id: user.id, name: user.name, role: user.role }, ...tokens });
  } catch (err) { return next(err); }
});

/* Troca de access token usando refresh com rotação e revogação do anterior. */
router.post('/refresh', (req, res, next) => {
  try {
    const token = req.cookies.refresh_token;
    let payload;
    try { payload = S.verifyToken(token, 'refresh'); } catch { throw Object.assign(new Error('Unauthorized'), { status: 401, code: 'UNAUTHORIZED' }); }
    const hash = S.hashToken(token);
    const row = db.prepare('SELECT * FROM refresh_tokens WHERE token_hash = ?').get(hash);
    if (!row || row.revoked || row.expires_at < Date.now()) throw Object.assign(new Error('Unauthorized'), { status: 401, code: 'UNAUTHORIZED' });

    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').run(hash);
    const user = db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(payload.sub);
    if (!user) throw Object.assign(new Error('Unauthorized'), { status: 401, code: 'UNAUTHORIZED' });
    return res.json(issueTokens(req, res, user));
  } catch (err) { return next(err); }
});

router.post('/logout', (req, res, next) => {
  try {
    const token = req.cookies.refresh_token;
    if (token) {
      try { db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').run(S.hashToken(token)); } catch { /* noop */ }
    }
    clearAuthCookies(res);
    S.audit(db, req, 'logout');
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

router.get('/me', S.requireAuth, (req, res, next) => {
  try {
    const user = db.prepare('SELECT id, name, email, role, totp_enabled FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(401).json({ error: 'UNAUTHORIZED' });
    return res.json({ id: user.id, name: user.name, email: user.email, role: user.role, twoFactor: !!user.totp_enabled });
  } catch (err) { return next(err); }
});

/* 2FA — segredo gravado desabilitado até a confirmação do código. */
router.post('/2fa/setup', S.requireAuth, (req, res, next) => {
  try {
    const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(req.user.id);
    const secret = S.newTotpSecret();
    db.prepare('UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?').run(secret, user.id);
    S.audit(db, req, '2fa.setup_started');
    return res.json({ secret, otpauthUri: S.otpauthUri(user.email, secret) });
  } catch (err) { return next(err); }
});

router.post('/2fa/verify', S.requireAuth, (req, res, next) => {
  try {
    const { token } = S.validate('totp', req.body);
    const user = db.prepare('SELECT totp_secret FROM users WHERE id = ?').get(req.user.id);
    if (!user || !user.totp_secret || !S.verifyTotp(user.totp_secret, token)) {
      return res.status(400).json({ error: 'INVALID_TOTP' });
    }
    db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(req.user.id);
    S.audit(db, req, '2fa.enabled');
    return res.json({ ok: true, twoFactor: true });
  } catch (err) { return next(err); }
});

/* Recuperação de senha — sempre 200 e token com hash, expirando em 15 min. */
router.post('/password/forgot', async (req, res, next) => {
  try {
    const { email } = S.validate('forgot', req.body);
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .run(S.hashToken(token), user.id, Date.now() + S.cfg.resetMinutes * 60000);
      // Em produção, integrar serviço de e-mail. Nunca logar o token em produção.
      if (process.env.NODE_ENV !== 'production') console.info('[DEV] reset token gerado:', token.slice(0, 8) + '...');
    }
    S.audit(db, req, 'password.forgot_requested', { email });
    return res.json({ ok: true, message: 'Se o e-mail existir, enviaremos as instruções.' });
  } catch (err) { return next(err); }
});

router.post('/password/reset', async (req, res, next) => {
  try {
    const data = S.validate('reset', req.body);
    const hash = S.hashToken(data.token);
    const row = db.prepare('SELECT * FROM reset_tokens WHERE token_hash = ?').get(hash);
    if (!row || row.used || row.expires_at < Date.now()) return res.status(400).json({ error: 'INVALID_TOKEN' });

    const newHash = await S.hashPassword(data.password);
    db.transaction(() => {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, row.user_id);
      db.prepare('UPDATE reset_tokens SET used = 1 WHERE token_hash = ?').run(hash);
      db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(row.user_id);
    })();
    S.audit(db, req, 'password.reset_completed', { userId: row.user_id });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

module.exports = router;
