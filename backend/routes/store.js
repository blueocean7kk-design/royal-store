'use strict';

/**
 * ROYAL — Loja, pedidos, upload e admin
 * Itens: 3, 11, 13, 17, 20, 25, 29, 30, 60
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const { db } = require('../lib/db');
const S = require('../lib/security');

const router = express.Router();
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './data/uploads');
fs.mkdirSync(uploadDir, { recursive: true });

/* 17 — Upload: tamanho, MIME e assinatura mágica (não confiar no nome/mimetype) */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.UPLOAD_MAX_BYTES || 262144), files: 1 },
  fileFilter: (req, file, cb) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) {
      const err = new Error('INVALID_MIME'); err.status = 400; err.code = 'INVALID_MIME';
      return cb(err);
    }
    return cb(null, true);
  }
});

function hasValidSignature(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return false;
  const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const webp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return png || jpg || webp;
}

/* Catálogo público — LIMIT/OFFSET validados e ligados como parâmetros. */
router.get('/products', (req, res, next) => {
  try {
    const { page, limit } = S.validate('listProducts', req.query);
    const rows = db.prepare('SELECT id, name, price_cents FROM products WHERE active = 1 ORDER BY id LIMIT ? OFFSET ?')
      .all(limit, (page - 1) * limit);
    return res.json({ page, limit, products: rows.map(p => ({ ...p, price: p.price_cents / 100 })) });
  } catch (err) { return next(err); }
});

/* 29 / 30 — Pedido: preço vem do banco, nunca do cliente; chave de idempotência. */
router.post('/orders', S.requireAuth, (req, res, next) => {
  try {
    const data = S.validate('createOrder', req.body);
    const key = req.get('idempotency-key');

    const result = S.withIdempotency(key, () => db.transaction(() => {
      let total = 0;
      const lines = [];
      for (const item of data.items) {
        const product = db.prepare('SELECT id, price_cents, active FROM products WHERE id = ?').get(item.productId);
        if (!product || !product.active) throw Object.assign(new Error('Produto indisponível'), { status: 400, code: 'PRODUCT_UNAVAILABLE' });
        total += product.price_cents * item.quantity;
        lines.push({ id: product.id, quantity: item.quantity, price: product.price_cents });
      }
      const info = db.prepare('INSERT INTO orders (user_id, total_cents, status, idempotency_key) VALUES (?, ?, ?, ?)')
        .run(req.user.id, total, 'pending', key);
      const orderId = Number(info.lastInsertRowid);
      const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)');
      lines.forEach(l => insertItem.run(orderId, l.id, l.quantity, l.price));
      return { id: orderId, totalCents: total, status: 'pending' };
    })());

    if (result.error) return res.status(400).json({ error: result.error });
    S.audit(db, req, 'order.created', { orderId: result.value.id, totalCents: result.value.totalCents });
    return res.status(201).json({ ...result.value, cached: !!result.cached });
  } catch (err) { return next(err); }
});

router.get('/orders/mine', S.requireAuth, (req, res, next) => {
  try {
    const rows = db.prepare('SELECT id, total_cents, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.user.id);
    return res.json({ orders: rows });
  } catch (err) { return next(err); }
});

/* Upload autenticado, fora da raiz pública, nome aleatório e permissão 0600. */
router.post('/uploads', S.requireAuth, upload.single('file'), (req, res, next) => {
  try {
    if (!req.file || !hasValidSignature(req.file.buffer)) throw Object.assign(new Error('Arquivo inválido'), { status: 400, code: 'INVALID_FILE' });
    const ext = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }[req.file.mimetype];
    const filename = crypto.randomUUID() + ext;
    fs.writeFileSync(path.join(uploadDir, filename), req.file.buffer, { mode: 0o600, flag: 'wx' });
    S.audit(db, req, 'upload.accepted', { filename, bytes: req.file.size });
    return res.status(201).json({ file: filename });
  } catch (err) { return next(err); }
});

/* 25 / 13 — Rotas administrativas com Role-Based Access Control. */
router.get('/admin/orders', S.requireAuth, S.requireRole('admin'), (req, res, next) => {
  try {
    const rows = db.prepare('SELECT id, user_id, total_cents, status, created_at FROM orders ORDER BY id DESC LIMIT 100').all();
    S.audit(db, req, 'admin.orders_listed');
    return res.json({ orders: rows });
  } catch (err) { return next(err); }
});

router.patch('/admin/orders/:id', S.requireAuth, S.requireRole('admin'), (req, res, next) => {
  try {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
    const { status } = z.object({ status: z.enum(['paid', 'refunded', 'cancelled']) }).strict().parse(req.body);
    const info = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (!info.changes) return res.status(404).json({ error: 'NOT_FOUND' });
    S.audit(db, req, 'admin.order_status_changed', { id, status });
    return res.json({ ok: true });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ error: 'VALIDATION_ERROR' });
    return next(err);
  }
});

router.get('/admin/audit', S.requireAuth, S.requireRole('admin'), (req, res, next) => {
  try {
    const rows = db.prepare('SELECT id, actor_id, action, ip, created_at FROM audit_logs ORDER BY id DESC LIMIT 200').all();
    return res.json({ logs: rows });
  } catch (err) { return next(err); }
});

module.exports = router;
