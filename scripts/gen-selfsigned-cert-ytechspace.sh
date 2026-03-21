#!/usr/bin/env bash
# Génère un certificat auto-signé pour ytechspace.duckdns.org (CN + SAN).
# Usage (depuis la racine du projet) : bash scripts/gen-selfsigned-cert-ytechspace.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN="${1:-ytechspace.duckdns.org}"
CERT_DIR="${ROOT}/certs"

mkdir -p "${CERT_DIR}"

openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "${CERT_DIR}/privkey.pem" \
  -out "${CERT_DIR}/fullchain.pem" \
  -subj "/CN=${DOMAIN}" \
  -addext "subjectAltName=DNS:${DOMAIN}"

chmod 600 "${CERT_DIR}/privkey.pem"
chmod 644 "${CERT_DIR}/fullchain.pem"

echo "OK: ${CERT_DIR}/fullchain.pem + privkey.pem pour ${DOMAIN}"
echo "Redémarre nginx: docker compose restart frontend"
