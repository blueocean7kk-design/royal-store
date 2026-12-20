# Royal — Loja de jogos Steam

Site demonstrativo de uma loja de keys Steam, com backend seguro, checklist de segurança e deploy automatizado.

## Estrutura

```
index.html            Loja (frontend)
privacidade.html      Política de privacidade (LGPD)
assets/               CSS e JS do frontend
backend/              API Express (autenticação, pedidos, webhooks)
deploy/               Dockerfile, nginx, compose, firewall
scripts/              Backup criptografado e varredura de segredos
.github/workflows/    CI de segurança + deploy no GitHub Pages
CHECKLIST_SEGURANCA.md  70 verificações com status
SECURITY.md           Resposta a incidentes, DR e rotação de segredos
.env.example          Modelo de variáveis (sem credenciais reais)
```

## Colocar no ar (GitHub Pages — frontend)

1. Publicar este repositório no GitHub.
2. Em **Settings → Pages → Build and deployment**, selecionar **GitHub Actions** como origem.
3. O workflow `.github/workflows/deploy-pages.yml` publica automaticamente a cada push em `main`.
4. URL final: `https://<seu-usuario>.github.io/<nome-do-repo>/`.

O frontend é uma demonstração funcional (carrinho, busca, carrossel). **Não processa pagamentos reais.**

## Rodar o backend

```bash
cd backend
cp ../.env.example .env   # preencher os segredos
npm install               # gera package-lock.json
npm run migrate
npm start
```

Endpoints principais:

- `GET /healthz`
- `GET /api/auth/csrf` → token CSRF (enviar como `X-CSRF-Token`)
- `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `/2fa/setup`, `/2fa/verify`
- `GET /api/store/products`
- `POST /api/store/orders` (requer `Idempotency-Key`)
- `POST /api/webhooks/payment` (HMAC SHA-256)

Para produção, usar `deploy/docker-compose.yml` com nginx/TLS e um Secret Manager.

## Segurança

```bash
python scripts/check-secrets.py .
cd backend && npm audit --audit-level=high && npm test
```

Ver `CHECKLIST_SEGURANCA.md` e `SECURITY.md`.
