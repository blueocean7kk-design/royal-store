#!/usr/bin/env bash
# ROYAL — Backup criptografado e teste de restauração (itens 16, 39, 40)
# Uso:
#   BACKUP_PASSPHRASE='...' bash scripts/backup.sh
#   BACKUP_PASSPHRASE='...' bash scripts/backup.sh --restore-test /caminho/backup.db.gz.enc
set -euo pipefail

DB_PATH="${DB_PATH:-./data/royal.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
PASS="${BACKUP_PASSPHRASE:-}"

if [ -z "$PASS" ]; then
  echo "Defina BACKUP_PASSPHRASE (use um Secret Manager em produção)." >&2
  exit 1
fi
mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "--restore-test" ]; then
  FILE="${2:-}"
  [ -f "$FILE" ] || { echo "Arquivo de backup não encontrado" >&2; exit 1; }
  TMP="$(mktemp)"
  openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in "$FILE" -out "$TMP"
  # Valida integridade sem sobrescrever o banco em produção
  sqlite3 "$TMP" 'PRAGMA integrity_check;' | grep -q '^ok$' || { echo "Falha na integridade" >&2; exit 1; }
  rm -f "$TMP"
  echo "Restauração de teste OK: integridade confirmada."
  exit 0
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
RAW="$BACKUP_DIR/royal-$STAMP.db"
ENC="$RAW.gz.enc"

# .backup produz snapshot consistente mesmo com o servidor rodando
sqlite3 "$DB_PATH" ".backup '$RAW'"
gzip -c "$RAW" > "$RAW.gz"
openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -in "$RAW.gz" -out "$ENC"
rm -f "$RAW" "$RAW.gz"
chmod 600 "$ENC"

echo "Backup criado: $ENC"
echo "Agende via cron: 0 3 * * * BACKUP_PASSPHRASE=... bash /caminho/scripts/backup.sh"
