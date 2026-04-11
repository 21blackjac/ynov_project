#!/usr/bin/env bash
# Issue Let's Encrypt cert on the HOST (recommended with docker-compose mounting /etc/letsencrypt).
# Requires: nginx/frontend up so port 80 serves /.well-known/acme-challenge/ from ./acme-webroot
#
#   export LE_EMAIL="you@example.com"
#   ./scripts/letsencrypt-certonly-host.sh
#
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DOMAIN="${LE_DOMAIN:-ytechspace.duckdns.org}"
if [[ -z "${LE_EMAIL:-}" ]]; then
  echo "Set LE_EMAIL, e.g. export LE_EMAIL='you@example.com'" >&2
  exit 1
fi

mkdir -p acme-webroot

echo "==> certbot certonly (webroot -> $ROOT/acme-webroot) for $DOMAIN"
sudo certbot certonly --webroot -w "$ROOT/acme-webroot" \
  -d "$DOMAIN" \
  --email "$LE_EMAIL" \
  --agree-tos \
  --no-eff-email \
  --non-interactive

echo "==> Restarting frontend (nginx loads /etc/letsencrypt/live/...)"
if [[ $(id -u) -eq 0 ]]; then docker restart ynov_project-frontend-1; else sudo docker restart ynov_project-frontend-1; fi

echo "Done. Open https://$DOMAIN"
