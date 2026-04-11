#!/usr/bin/env bash
# Install Nginx Fail2ban jails for host-mounted logs (see deploy/fail2ban/jail.d/ynov-nginx.local).
# Run on the Linux server from the project root with sudo:
#   sudo ./scripts/install-fail2ban-nginx-jails.sh
set -eu
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ $(id -u) -ne 0 ]]; then
  echo "Run with sudo." >&2
  exit 1
fi
if ! command -v fail2ban-client >/dev/null 2>&1; then
  echo "Install fail2ban first: apt install -y fail2ban" >&2
  exit 1
fi
install -m 644 "$ROOT/deploy/fail2ban/jail.d/ynov-nginx.local" /etc/fail2ban/jail.d/ynov-nginx.local
fail2ban-client reload
echo "Active jails:"
fail2ban-client status
