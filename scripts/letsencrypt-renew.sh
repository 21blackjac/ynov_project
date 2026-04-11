#!/usr/bin/env bash
# Renew certs on the HOST and reload nginx when a cert actually renews.
# Intended for: Certbot on Linux + nginx container mounting /etc/letsencrypt:ro
#
# Cron (root), restarts frontend only when Certbot renews a cert:
#   0 3 * * * cd /home/ubuntu/ynov_project && ./scripts/letsencrypt-renew.sh >> /var/log/letsencrypt-renew.log 2>&1
#
# Manual (non-root): sudo ./scripts/letsencrypt-renew.sh
#
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DOMAIN="${LE_DOMAIN:-ytechspace.duckdns.org}"
WEBROOT="$ROOT/acme-webroot"
mkdir -p "$WEBROOT"

CERTBOT=(certbot)
if [[ $(id -u) -ne 0 ]]; then
  CERTBOT=(sudo certbot)
fi

# Restart nginx only when a certificate was renewed (deploy-hook, not every night).
# Prefer explicit container name so this works without Docker Compose v2 plugin.
if [[ $(id -u) -eq 0 ]]; then
  DEPLOY_HOOK="docker restart ynov_project-frontend-1"
else
  DEPLOY_HOOK="sudo docker restart ynov_project-frontend-1"
fi

if [[ -d "/etc/letsencrypt/live/$DOMAIN" ]] && command -v certbot >/dev/null 2>&1; then
  "${CERTBOT[@]}" renew --quiet --deploy-hook "$DEPLOY_HOOK"
  echo "Host certbot renew finished for $DOMAIN (frontend restarted only if a cert renewed)."
  exit 0
fi

echo "No host cert at /etc/letsencrypt/live/$DOMAIN — trying Docker Certbot volume flow (legacy)."
docker compose --profile tls run --rm certbot renew \
  --webroot -w /var/www/certbot \
  --non-interactive

if docker compose --profile tls run --rm --entrypoint sh certbot -c \
  "test -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem && test -f /etc/letsencrypt/live/$DOMAIN/privkey.pem"; then
  docker compose --profile tls run --rm --entrypoint sh certbot -c \
    "cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /nginx-certs/ && cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /nginx-certs/ && chmod 644 /nginx-certs/fullchain.pem && chmod 600 /nginx-certs/privkey.pem"
  if [[ $(id -u) -eq 0 ]]; then docker restart ynov_project-frontend-1; else sudo docker restart ynov_project-frontend-1; fi
  echo "Renew finished (copied PEMs to ./certs — legacy; prefer host /etc/letsencrypt mount)."
else
  echo "No certificate in Docker certbot volume for $DOMAIN."
  echo "Use: ./scripts/letsencrypt-certonly-host.sh after nginx serves ACME on port 80."
fi
