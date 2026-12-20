#!/usr/bin/env bash
# ROYAL — Firewall mínimo (itens 34, 64, 65, 66)
# Executar no SERVIDOR com privilégios: sudo bash firewall.sh
set -euo pipefail

# Política padrão: negar entrada, permitir saída
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Portas estritamente necessárias
sudo ufw allow 22/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP -> redireciona HTTPS'
sudo ufw allow 443/tcp comment 'HTTPS'

# Nunca liberar portas de banco (3306, 5432, 27017, 6379...)
sudo ufw deny 3306/tcp
sudo ufw deny 5432/tcp
sudo ufw deny 27017/tcp
sudo ufw deny 6379/tcp

sudo ufw --force enable
sudo ufw status verbose

# 65 — SSH somente por chave:
# No /etc/ssh/sshd_config: PasswordAuthentication no / PermitRootLogin no
# Depois: sudo systemctl restart sshd
