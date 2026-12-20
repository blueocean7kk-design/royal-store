# ROYAL — Checklist Completo de Segurança (70 verificações)

Status dos itens no projeto. Legenda:

- ✅ **Código** — implementado e verificável no repositório
- ⚙️ **Deploy/Script** — implementado, mas depende de configuração no servidor
- 🔐 **Produção** — requer ação externa (domínio, certificado, Secret Manager)
- 📋 **Processo** — política/documentação a ser seguida pela equipe

---

| # | Verificação | Status | Onde / como validar |
|---|---|---|---|
| 1 | HTTPS ativo em todas as páginas | ⚙️ Deploy | `deploy/nginx.conf` — redirect 80 → 443 |
| 2 | Certificado SSL/TLS válido | 🔐 Produção | `certbot --nginx -d seudominio.com`; TLS 1.2/1.3 |
| 3 | Proteção contra SQL Injection | ✅ Código | `backend/lib/db.js` — `prepare(?).run(...)`, sem concatenação |
| 4 | Proteção contra XSS | ✅ Código | CSP `script-src 'self'` (sem `unsafe-inline`) + zod no backend |
| 5 | Proteção contra CSRF | ✅ Código | `lib/security.js` — `csrfMiddleware` + header `X-CSRF-Token` |
| 6 | Senhas com hash seguro (Argon2id) | ✅ Código | `lib/security.js` → `hashPassword()` |
| 7 | Autenticação de dois fatores (2FA) | ✅ Código | `routes/auth.js` → `/2fa/setup` e `/2fa/verify` (TOTP) |
| 8 | Limite de tentativas de login | ✅ Código | `lib/security.js` → `loginStatus/loginFail` |
| 9 | Proteção contra força bruta | ✅ Código | Limiter de login + rate limit global em `server.js` |
| 10 | Cookies HttpOnly, Secure e SameSite | ✅ Código | `routes/auth.js` → `baseCookie` |
| 11 | Validação de dados no backend | ✅ Código | `lib/security.js` → schemas zod `.strict()` |
| 12 | Proteção das APIs | ✅ Código | `server.js` — auth + RBAC + CORS + rate limit |
| 13 | Controle de permissões de usuários | ✅ Código | `requireRole('admin')` em `routes/store.js` |
| 14 | Banco de dados protegido | ✅ Código | SQLite WAL, FK ativas, arquivo fora da raiz pública |
| 15 | Credenciais fora do código-fonte | ✅ Config | `dotenv` em `server.js`; variáveis em `.env` |
| 16 | Backups automáticos e protegidos | ⚙️ Script | `scripts/backup.sh` (snapshot + AES-256-CBC) |
| 17 | Proteção contra upload malicioso | ✅ Código | `routes/store.js` — MIME, assinatura mágica, 0600 |
| 18 | Rate Limiting | ✅ Código | `express-rate-limit` + `limit_req` no nginx |
| 19 | Proteção contra DDoS | ⚙️ Infra | nginx `limit_req`/`limit_conn`; recomendado WAF/CDN |
| 20 | Logs de atividades | ✅ Código | `winston` + tabela `audit_logs` |
| 21 | Monitoramento de atividades suspeitas | 📋 Processo | `audit_logs` + integrar alertas/SIEM |
| 22 | Tratamento seguro de erros | ✅ Código | `safeError()` — sem stack trace ao cliente |
| 23 | Dependências atualizadas | ⚙️ CI | `.github/dependabot.yml` (semanal) |
| 24 | Verificação de vulnerabilidades | ✅ CI | `npm audit` + OWASP ZAP no workflow |
| 25 | Proteção das rotas administrativas | ✅ Código | `/api/store/admin/*` com `requireAuth` + `requireRole` |
| 26 | Sessões seguras | ✅ Código | Access 15 min, refresh 7 dias com rotação e revogação |
| 27 | Recuperação de senha segura | ✅ Código | Token 32 bytes, hash SHA-256, 15 min, resposta genérica |
| 28 | Webhooks de pagamento autenticados | ✅ Código | `routes/webhooks.js` — HMAC SHA-256 + `timingSafeEqual` |
| 29 | Validação de pagamentos no servidor | ✅ Código | `routes/store.js` — total calculado do banco, nunca do cliente |
| 30 | Proteção contra pedidos duplicados | ✅ Código | `withIdempotency()` + header `Idempotency-Key` |
| 31 | Política de privacidade e LGPD | ✅ Documento | `privacidade.html` |
| 32 | Proteção de dados pessoais | ✅ Código | Hash de senha, minimização, RBAC, direitos do titular |
| 33 | Configuração segura do servidor | ✅ Código | `server.js` — helmet, `disable('x-powered-by')` |
| 34 | Firewall configurado | ⚙️ Script | `deploy/firewall.sh` (ufw) |
| 35 | Revisão de código | 📋 Processo | Exigir PR + aprovação e proteger a branch `main` |
| 36 | Testes de segurança (OWASP ZAP) | ✅ CI | `.github/workflows/security.yml` |
| 37 | Testes de autorização/acesso | ✅ Código | `backend/test/security.test.js` + `requireRole` |
| 38 | Plano de resposta a incidentes | 📋 Documento | `SECURITY.md` |
| 39 | Plano de recuperação de desastres | 📋 Documento | `SECURITY.md` + `scripts/backup.sh` |
| 40 | Teste de restauração dos backups | ⚙️ Script | `backup.sh --restore-test` (PRAGMA integrity_check) |
| 41 | Utilizar arquivo `.env` | ✅ Config | `.env.example` + `dotenv.config()` |
| 42 | Adicionar `.env` ao `.gitignore` | ✅ Config | `.gitignore` (com exceção para `.env.example`) |
| 43 | Nunca enviar `.env` ao GitHub | ✅ CI | `.gitignore` + `check-secrets.py` + GitHub secret scanning |
| 44 | `.env.example` sem credenciais reais | ✅ Config | Apenas placeholders |
| 45 | API keys não expostas no frontend | ✅ Código | Nenhuma chave em `index.html`, `assets/` ou `privacidade.html` |
| 46 | Senhas diretamente no código | ✅ CI | Varredura `scripts/check-secrets.py` |
| 47 | Secret Manager em produção | 🔐 Produção | Migrar `.env` para AWS/GCP/Vault — ver `SECURITY.md` |
| 48 | Rotacionar chaves e credenciais | 📋 Processo | Trimestral (JWT/CSRF) e imediato em incidente |
| 49 | Separar dev e produção | ✅ Config | `NODE_ENV` + arquivos `.env` distintos |
| 50 | Desativar DEBUG em produção | ✅ Código | `NODE_ENV=production` no Docker; erros genéricos |
| 51 | Proteger arquivos de configuração | ✅ Código | `chmod 600`, `USER node`, nginx `deny all` |
| 52 | Restringir permissões dos arquivos | ✅ Código | Dockerfile `USER node`; uploads `0o600` |
| 53 | Não expor arquivos `.git` | ✅ Deploy | nginx `location ~ /\.(?!well-known)` + static explícito |
| 54 | Não expor arquivos `.env` | ✅ Deploy | nginx `deny` para `.env`/`.sqlite`/`.log` |
| 55 | Configurar CORS corretamente | ✅ Código | `server.js` — whitelist `CORS_ORIGINS` + credentials |
| 56 | Configurar CSP | ✅ Código | Helmet CSP + meta CSP no HTML (sem `unsafe-inline`) |
| 57 | Configurar HSTS | ✅ Deploy | Helmet + nginx `max-age=15552000; preload` |
| 58 | Configurar X-Content-Type-Options | ✅ Código/Deploy | Helmet + nginx `nosniff` |
| 59 | Configurar Referrer-Policy | ✅ Código/Deploy | Helmet, nginx e meta `strict-origin-when-cross-origin` |
| 60 | Permissões mínimas para serviços | ✅ Config | `cap_drop: ALL` + `no-new-privileges` no compose |
| 61 | Isolar ambientes dev/prod | ✅ Config | `docker-compose.yml` + `.env.example` |
| 62 | Não executar aplicação como root | ✅ Docker | `USER node` no Dockerfile |
| 63 | SO e servidor atualizados | ⚙️ Processo | `node:20.11.1-alpine` + patches via dependabot/apt |
| 64 | Firewall com portas necessárias | ⚙️ Script | `deploy/firewall.sh` — apenas 22/80/443 |
| 65 | Proteger SSH com chave | 📋 Processo | `PasswordAuthentication no` (instruções no script) |
| 66 | Desabilitar serviços desnecessários | ✅ Docker | Imagem mínima; nenhum servidor de banco separado |
| 67 | Não expor portas internas do banco | ✅ Config | SQLite em volume, sem `ports:` no compose |
| 68 | Verificar vazamento de segredos no repo | ✅ CI | `check-secrets.py` + GitHub secret scanning |
| 69 | Fixar versões das dependências | ✅ Config | Versões exatas em `backend/package.json` |
| 70 | Gerar e proteger lockfile | ⚙️ Config | `npm install` gera `package-lock.json`; **não** está no `.gitignore`; usar `npm ci` |

---

## Comandos de validação

```bash
# 1. Segredos no código
python scripts/check-secrets.py .

# 2. Dependências e testes
cd backend && npm ci && npm audit --audit-level=high && npm test

# 3. Cabeçalhos em produção
curl -I https://seudominio.com

# 4. Integridade do backup
BACKUP_PASSPHRASE='...' bash scripts/backup.sh --restore-test backups/arquivo.db.gz.enc
```

## Antes de publicar (checklist final)

- [ ] Substituir `seudominio.com` por domínio real e emitir certificado
- [ ] Preencher `.env` com segredos aleatórios e migrar para Secret Manager
- [ ] Trocar e-mails `@...example` por endereços reais
- [ ] Gerar `backend/package-lock.json` com `npm install` e commitar
- [ ] Configurar GitHub Branch Protection + revisão obrigatória
- [ ] Agendar backup diário e teste de restauração mensal
- [ ] Configurar WAF/CDN para camada extra contra DDoS
- [ ] Habilitar GitHub secret scanning e Dependabot alerts
