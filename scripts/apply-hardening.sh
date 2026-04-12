#!/usr/bin/env bash
# Apply Lynis-oriented hardening on Ubuntu 22.04+ (Docker host).
# Run on the server with sudo: sudo ./scripts/apply-hardening.sh
#
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
H="$ROOT/deploy/hardening"

if [[ $(id -u) -ne 0 ]]; then
  echo "Run with sudo from the project root." >&2
  exit 1
fi

echo "==> Optional packages (Lynis DEB-* / PKGS-*)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y libpam-tmpdir apt-listchanges debsums auditd audispd-plugins

echo "==> Sysctl (/etc/sysctl.d/99-ynov.conf)"
install -m 644 "$H/sysctl-99-ynov.conf" /etc/sysctl.d/99-ynov.conf
sysctl --system

echo "==> SSH hardening (/etc/ssh/sshd_config.d/99-ynov.conf)"
install -m 644 "$H/sshd-99-ynov.conf" /etc/ssh/sshd_config.d/99-ynov.conf
if sshd -t; then
  systemctl reload sshd || systemctl reload ssh
  echo "    sshd config OK, reloaded."
else
  echo "sshd -t failed — removing drop-in" >&2
  rm -f /etc/ssh/sshd_config.d/99-ynov.conf
  exit 1
fi

echo "==> auditd"
systemctl enable --now auditd

echo "==> PAM tmpdir (log out/in to apply)"
pam-auth-update --package || true

echo "Done. Re-run: sudo lynis audit system"
echo "Hardening index typically moves +3–8 points; exact score depends on profile."
