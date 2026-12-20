# ROYAL — Imagem de produção (item 62: não executar como root)
FROM node:20.11.1-alpine

WORKDIR /var/www/royal

# Usuário sem privilégios
RUN addgroup -S node && adduser -S -G node node

# Instala dependências com lockfile (item 70)
COPY backend/package.json backend/package-lock.json* ./backend/
RUN cd backend && npm ci --omit=dev && npm cache clean --force

# Código da aplicação e frontend público
COPY backend ./backend
COPY index.html privacidade.html ./
COPY assets ./assets

RUN mkdir -p data/uploads && chown -R node:node /var/www/royal

USER node
WORKDIR /var/www/royal/backend

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/healthz',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
