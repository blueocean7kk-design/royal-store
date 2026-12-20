'use strict';

/**
 * ROYAL — Testes unitários de segurança (itens 23, 24, 37)
 * Executar: npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'a'.repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || 'b'.repeat(48);

const S = require('../lib/security');

test('Senha é armazenada com Argon2id e verificada', async () => {
  const hash = await S.hashPassword('SenhaForte404!');
  assert.match(hash, /^\$argon2id\$/);
  assert.equal(await S.verifyPassword(hash, 'SenhaForte404!'), true);
  assert.equal(await S.verifyPassword(hash, 'senha-errada'), false);
});

test('TOTP aceita código válido e rejeita inválido', () => {
  const secret = S.newTotpSecret();
  const { authenticator } = require('otplib');
  const token = authenticator.generate(secret);
  assert.equal(S.verifyTotp(secret, token), true);
  assert.equal(S.verifyTotp(secret, '000000'), false);
  assert.equal(S.verifyTotp(secret, 'abc'), false);
});

test('Comparação de HMAC é constante e correta', () => {
  const secret = 'webhook-secret-de-teste'; // security-allow: fixture de teste
  const body = Buffer.from('{"id":"123"}');
  const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
  assert.equal(S.verifyHmac(body, sig, secret), true);
  assert.equal(S.verifyHmac(body, sig, 'outro-segredo'), false);
  assert.equal(S.verifyHmac(body, undefined, secret), false);
});

test('CSRF usa HMAC ligado à sessão', () => {
  assert.equal(S.csrfToken('sessao-a'), S.csrfToken('sessao-a'));
  assert.notEqual(S.csrfToken('sessao-a'), S.csrfToken('sessao-b'));
});

test('Validação rejeita campos extras e dados inválidos', () => {
  assert.throws(() => S.validate('login', { email: 'x', password: 'y', admin: true }), { status: 400 });
  assert.throws(() => S.validate('register', { name: 'A', email: 'invalido', password: 'curta' }), { status: 400 });
  const ok = S.validate('register', { name: 'Royal', email: 'cli@example.com', password: 'SenhaForte404!' }); // security-allow: fixture de teste
  assert.equal(ok.email, 'cli@example.com');
});

test('Access token curto não é aceito como refresh', () => {
  const token = S.signAccess({ id: 1, role: 'customer' });
  assert.throws(() => S.verifyToken(token, 'refresh'));
  assert.equal(S.verifyToken(token, 'access').sub, 1);
});

test('Idempotência retorna o mesmo valor para a mesma chave', () => {
  let calls = 0;
  const a = S.withIdempotency('chave-unica', () => ++calls);
  const b = S.withIdempotency('chave-unica', () => ++calls);
  assert.equal(a.value, 1);
  assert.equal(b.value, 1);
  assert.equal(b.cached, true);
  assert.equal(calls, 1);
});
