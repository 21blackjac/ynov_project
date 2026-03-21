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

# Copy only if this host has ever run certonly here (certbot_etc volume populated).
# If you only copied ./certs from another server, live/… does not exist → skip copy (no error).
if docker compose --profile tls run --rm --entrypoint sh certbot -c \
  "test -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem && test -f /etc/letsencrypt/live/$DOMAIN/privkey.pem"; then
  docker compose --profile tls run --rm --entrypoint sh certbot -c \
    "cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /nginx-certs/ && cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /nginx-certs/ && chmod 644 /nginx-certs/fullchain.pem && chmod 600 /nginx-certs/privkey.pem"
  docker compose restart frontend
  echo "Renew check finished for $DOMAIN (copied PEMs to ./certs, frontend restarted)."
else
  echo "No certificate in Docker certbot volume for $DOMAIN — skipping copy/restart."
  echo "If ./certs came from another machine: renew there, re-copy PEMs, then: docker compose restart frontend"
  echo "Or run once on this host: ./scripts/letsencrypt-certonly.sh (or letsencrypt-certonly-host.sh)"
fi
