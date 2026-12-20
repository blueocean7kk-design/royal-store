# Segurança — Royal

## Versões suportadas

| Versão | Suporte |
|---|---|
| 1.x (atual) | ✅ Correções de segurança |
| < 1.0 | ❌ Sem suporte |

## Reportando vulnerabilidades

**Não abra issues públicas.** Envie details para `seguranca@royal.example` (substitua pelo e-mail real) incluindo:

- tipo de vulnerabilidade e impacto;
- passos para reproduzir (PoC mínimo);
- versão afetada e ambiente;
- sugestão de correção, se houver.

Prazo de resposta: **48h** para acusar recebimento e **7 dias** para diagnóstico. Divulgação coordenada após a correção.

## Resposta a incidentes (item 38)

1. **Detecção** — alertas de rate limit, logs de auditoria (`audit_logs`) ou relatório externo.
2. **Contenção** — revogar tokens (`refresh_tokens.revoked`), bloquear IP no nginx/firewall, desabilitar conta afetada.
3. **Erradicação** — corrigir causa, rotacionar segredos expostos, atualizar dependências.
4. **Recuperação** — restaurar backup íntegro, revalidar sessões, monitorar por 72h.
5. **Comunicação** — notificar titulares/autoridades conforme LGPD (art. 48) se houver risco.
6. **Lições aprendidas** — registrar em `audit_logs` e atualizar este documento.

## Recuperação de desastres (itens 39, 40)

- Backups diários criptografados: `scripts/backup.sh` (AES-256-CBC + PBKDF2).
- Guardar cópias em local fora do servidor (S3 com versionamento/object lock).
- Teste mensal: `BACKUP_PASSPHRASE=... bash scripts/backup.sh --restore-test backups/arquivo.db.gz.enc`.
- RTO alvo: 2h · RPO alvo: 24h.

## Segredos (itens 41–50, 68)

- Nunca versionar `.env`; use `.env.example` como modelo.
- Em produção, **Substituir variáveis por Secret Manager** (AWS Secrets Manager, GCP Secret Manager ou HashiCorp Vault).
- Gere segredos com: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- Rotação: JWT/CSRF a cada 90 dias; webhook secret conforme provedor; senhas de banco/imediato após suspeita.
- Separe ambientes: dev, staging e produção com segredos distintos.
- Verificação automática: `python scripts/check-secrets.py .` (também no CI).

## Operação segura (itens 61–67)

- Imagem Docker roda como usuário `node` (não root), com `cap_drop: ALL` e `no-new-privileges`.
- SSH apenas por chave (`PasswordAuthentication no`, `PermitRootLogin no`).
- Firewall `ufw` com apenas 22/80/443; nenhuma porta de banco exposta.
- Dependências fixadas em `package.json` + `package-lock.json` versionado; `npm ci` no deploy.

## Validação rápida

```bash
cd backend
npm ci
npm audit --audit-level=high
npm test
cd ..
python scripts/check-secrets.py .
```

Em produção, conferir cabeçalhos:

```bash
curl -I https://seudominio.com
# Esperado: Strict-Transport-Security, X-Content-Type-Options,
# Referrer-Policy, Content-Security-Policy, X-Frame-Options
```
