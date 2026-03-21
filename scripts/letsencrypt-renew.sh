#!/usr/bin/env bash
# Renew Let's Encrypt certs if due, copy to ./certs, restart nginx.
# Suitable for cron twice a week, e.g.:
#   0 3 * * 1,4 cd /path/to/ynov_project && LE_DOMAIN=ytechspace.duckdns.org ./scripts/letsencrypt-renew.sh >> /var/log/letsencrypt-renew.log 2>&1

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DOMAIN="${LE_DOMAIN:-ytechspace.duckdns.org}"

docker compose --profile tls run --rm certbot renew \
  --webroot -w /var/www/certbot \
  --non-interactive

docker compose --profile tls run --rm --entrypoint sh certbot -c \
  "cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /nginx-certs/ && cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /nginx-certs/ && chmod 644 /nginx-certs/fullchain.pem && chmod 600 /nginx-certs/privkey.pem"

docker compose restart frontend

echo "Renew check finished for $DOMAIN"
