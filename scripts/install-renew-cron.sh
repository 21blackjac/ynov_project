#!/usr/bin/env bash
# Run on the server once (as root): merges a nightly certbot renew into root's crontab.
set -eu
LINE='0 3 * * * /home/ubuntu/ynov_project/scripts/letsencrypt-renew.sh >> /var/log/letsencrypt-renew.log 2>&1'
(crontab -l 2>/dev/null | grep -v 'letsencrypt-renew.sh' || true; echo "$LINE") | crontab -
echo "Root crontab is now:"
crontab -l
