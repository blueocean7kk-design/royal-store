'use strict';

/**
 * ROYAL — Servidor Express
 * Itens: 1, 2, 10, 12, 18, 19, 22, 33, 50, 51, 53, 54, 55, 56, 57, 58, 59, 60, 62, 66
 */
const path = require('node:path');
const http = require('node:http');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const winston = require('winston');

const S = require('./lib/security');
const { initDb } = require('./lib/db');
const authRoutes = require('./routes/auth');
const storeRoutes = require('./routes/store');
const webhookRoutes = require('./routes/webhooks');

S.assertSecrets();
initDb();

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});

const app = express();
app.disable('x-powered-by');
const trustProxy = Number(process.env.TRUST_PROXY || 0);
if (trustProxy > 0) app.set('trust proxy', trustProxy);

/* 33 / 56 / 57 / 58 / 59 — Cabeçalhos de segurança */
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'https://shared.akamai.steamstatic.com', 'data:'],
      connectSrc: ["'self'"],
      workerSrc: ["'none'"],
      ...(process.env.NODE_ENV === 'production' ? { upgradeInsecureRequests: [] } : {})
    }
  },
  hsts: process.env.NODE_ENV === 'production'
    ? { maxAge: 15552000, includeSubDomains: true, preload: true }
    : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  frameguard: { action: 'deny' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
  crossOriginEmbedderPolicy: false
}));

/* 55 — CORS com lista de origens permitidas */
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error('CORS_NOT_ALLOWED')),
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'Idempotency-Key', 'X-Webhook-Signature', 'X-Signature']
}));

/* 18 / 19 — Rate limit global (DDoS camada app; usar também CDN/WAF) */
app.use(rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 900000),
  limit: Number(process.env.RATE_LIMIT_MAX || 100),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  validate: { trustProxy: trustProxy > 0 },
  message: { error: 'RATE_LIMITED' }
}));

app.use(cookieParser(process.env.SESSION_SECRET || process.env.JWT_SECRET));
app.use(S.sessionMiddleware);

/* Webhooks usam corpo RAW para HMAC — montar antes do express.json */
app.use('/api/webhooks', webhookRoutes);

app.use(express.json({ limit: '100kb', strict: true }));

/* 5 — CSRF apenas nas rotas de aplicação (webhooks usam assinatura) */
app.use('/api/auth', S.csrfMiddleware, authRoutes);
app.use('/api/store', S.csrfMiddleware, storeRoutes);

app.get('/healthz', (req, res) => res.json({ status: 'ok', env: process.env.NODE_ENV || 'development' }));

/* 53 / 54 — Servir APENAS os arquivos públicos (nunca .env, .git, backend, data) */
const frontend = path.resolve(__dirname, '..');
const sendPublic = file => (req, res, next) => res.sendFile(path.join(frontend, file), err => err ? next(err) : undefined);
app.get('/', sendPublic('index.html'));
app.get('/privacidade.html', sendPublic('privacidade.html'));
app.use('/assets', express.static(path.join(frontend, 'assets'), { dotfiles: 'ignore', index: false, maxAge: '1h' }));

app.use((req, res) => res.status(404).json({ error: 'NOT_FOUND' }));

/* 22 — Erros genéricos ao cliente, detalhes apenas nos logs */
app.use((err, req, res, next) => S.safeError(err, req, res, next, logger));

const port = Number(process.env.PORT || 3000);
const server = http.createServer(app);
server.listen(port, () => logger.info(`Royal rodando na porta ${port} (${process.env.NODE_ENV || 'development'})`));

function shutdown(signal) {
  logger.info(`Encerrando por ${signal}`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', err => { logger.error({ err }, 'unhandledRejection'); process.exit(1); });
process.on('uncaughtException', err => { logger.error({ err }, 'uncaughtException'); process.exit(1); });
