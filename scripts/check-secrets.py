#!/usr/bin/env python3
"""ROYAL — Verificação de vazamento de segredos (itens 43, 46, 68).

Uso: python scripts/check-secrets.py [diretorio]
Sai com código 1 se encontrar padrões de credenciais reais.
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()

SKIP_DIRS = {
    ".git", "node_modules", "data", "backups", "coverage", "dist",
    "build", "__pycache__", "zap-report", "certs"
}
SKIP_FILES = {".env.example", "check-secrets.py"}
SKIP_SUFFIX = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".sqlite", ".gz", ".enc", ".pdf", ".lock")

# Padrões de alta confiança: chaves reais e dados sensíveis embutidos
PATTERNS = [
    ("stripe_live", re.compile(r"sk_live_[0-9a-zA-Z]{16,}")),
    ("aws_access_key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("github_token", re.compile(r"gh[pousr]_[0-9a-zA-Z]{20,}")),
    ("google_api_key", re.compile(r"AIza[0-9A-Za-z_-]{30,}")),
    ("private_key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("jwt_in_code", re.compile(r"eyJ[0-9a-zA-Z_-]{10,}\.[0-9a-zA-Z_-]{10,}\.[0-9a-zA-Z_-]{10,}")),
    ("hardcoded_secret", re.compile(r"(?i)(secret|senha|password|passwd|api[_-]?key)\s*[:=]\s*['\"][^'\"]{12,}['\"]")),
]


def scan() -> int:
    findings = []
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.name in SKIP_FILES or path.name.endswith(SKIP_SUFFIX):
            continue
        if path.name.startswith(".env") and path.name != ".env.example":
            # .env deve existir localmente, mas nunca ser versionado
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for line_no, line in enumerate(text.splitlines(), 1):
            # Permite isenção explícita e auditável para fixtures de teste
            if "security-allow" in line:
                continue
            for label, pattern in PATTERNS:
                if pattern.search(line):
                    findings.append((path.relative_to(ROOT), line_no, label))

    if findings:
        print("SEGREDOS EM POTENCIAL ENCONTRADOS:")
        for path, line_no, label in findings[:50]:
            print(f"  {path}:{line_no} -> {label}")
        print(f"Total: {len(findings)}")
        return 1

    print("OK: nenhum segredo detectado nos arquivos verificados.")
    print("Observação: confira também o histórico do Git (git log -p) antes de publicar.")
    return 0


if __name__ == "__main__":
    raise SystemExit(scan())
