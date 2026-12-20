'use strict';

/**
 * ROYAL — Webhooks de pagamento
 * Itens: 28, 29, 30 — assinatura HMAC, validação no servidor, idempotência.
 * O valor recebido é conferido com o banco; NUNCA alteramos total vindo do payload.
 */
const express = require('express');
const { db } = require('../lib/db');
const S = require('../lib/security');

const router = express.Router();

router.post(
  '/payment',
  express.raw({ type: 'application/json', limit: '100kb' }),
  (req, res, next) => {
    try {
      const signature = req.get('x-webhook-signature') || req.get('x-signature');
      if (!S.verifyHmac(req.body, signature, process.env.WEBHOOK_SECRET || '')) {
        return res.status(401).json({ error: 'INVALID_SIGNATURE' });
      }

      let payload;
      try { payload = JSON.parse(req.body.toString('utf8')); }
      catch { return res.status(400).json({ error: 'INVALID_JSON' }); }

      // amount é informado em CENTAVOS e conferido com o valor gravado no banco.
      const event = S.validate('webhook', payload);

      const result = S.withIdempotency(`webhook:${event.id}`, () => {
        const order = db.prepare('SELECT id, total_cents, status FROM orders WHERE id = ?').get(event.orderId);
        if (!order) throw Object.assign(new Error('Pedido não encontrado'), { status: 404, code: 'ORDER_NOT_FOUND' });
        if (event.amount !== order.total_cents) {
          throw Object.assign(new Error('Valor divergente'), { status: 400, code: 'AMOUNT_MISMATCH' });
        }

        let nextStatus = null;
        if (event.type === 'payment.approved' && order.status === 'pending') nextStatus = 'paid';
        if (event.type === 'payment.refunded' && order.status === 'paid') nextStatus = 'refunded';
        if (nextStatus) db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, order.id);
        return { ok: true, orderId: order.id, status: nextStatus || order.status };
      });

      if (result.error) return res.status(400).json({ error: result.error });
      S.audit(db, req, 'webhook.processed', { eventId: event.id, orderId: event.orderId });
      return res.json(result.value);
    } catch (err) { return next(err); }
  }
);

module.exports = router;
