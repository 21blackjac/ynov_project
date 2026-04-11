#!/usr/bin/env bash
# Issue a Let's Encrypt certificate via Docker Certbot and copy PEMs into ./certs (legacy).
# Production setup: mount host /etc/letsencrypt in docker-compose and use:
#   ./scripts/letsencrypt-certonly-host.sh
#
# Run on the Linux server from the project root, AFTER:
#   - DNS A record points to this host
#   - Ports 80/443 open
#   - mkdir -p acme-webroot certs && docker compose up -d
#
# Usage:
#   export LE_EMAIL="you@example.com"
#   ./scripts/letsencrypt-certonly.sh
# Do not use plain `sudo ./scripts/...` — it drops LE_EMAIL. Use ./scripts/... (docker group)
#   or: sudo -E ./scripts/letsencrypt-certonly.sh
# Optional:
#   export LE_DOMAIN="ytechspace.duckdns.org"

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DOMAIN="${LE_DOMAIN:-ytechspace.duckdns.org}"
if [[ -z "${LE_EMAIL:-}" ]]; then
  echo "LE_EMAIL is empty. Example: export LE_EMAIL='you@example.com'" >&2
  echo "Tip: if you ran with sudo, the export was not inherited — use ./scripts/letsencrypt-certonly.sh (no sudo) or sudo -E ./scripts/letsencrypt-certonly.sh" >&2
  exit 1
fi

mkdir -p acme-webroot certs

echo "==> Requesting certificate for $DOMAIN (webroot: ./acme-webroot)"
docker compose --profile tls run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d "$DOMAIN" \
  --email "$LE_EMAIL" \
  --agree-tos \
  --no-eff-email \
  --non-interactive

echo "==> Copying fullchain.pem and privkey.pem to ./certs"
docker compose --profile tls run --rm --entrypoint sh certbot -c \
  "cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /nginx-certs/ && cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /nginx-certs/ && chmod 644 /nginx-certs/fullchain.pem && chmod 600 /nginx-certs/privkey.pem"

echo "==> Restarting frontend (nginx)"
docker compose restart frontend

echo "Done. Open https://$DOMAIN — the padlock should be valid."
