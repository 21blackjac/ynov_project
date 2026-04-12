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

export DEBIAN_FRONTEND=noninteractive

echo "==> Packages (Lynis DEB/PKGS/HRDN/FINT/ACCT/TOOL)"
apt-get update -qq
apt-get install -y \
  curl \
  dma \
  libpam-tmpdir apt-listchanges debsums \
  libpam-pwquality \
  auditd audispd-plugins \
  sysstat acct \
  ansible-core \
  aide aide-common
# Rootkit tools: avoid pulling postfix via Recommends (Lynis MAIL-8818/8820 noise)
apt-get install -y --no-install-recommends rkhunter chkrootkit
# Optional (not on all mirrors / arch — Lynis PKGS-* suggestions)
apt-get install -y apt-listbugs 2>/dev/null || true
apt-get install -y apt-show-versions 2>/dev/null || true

echo "==> Remove optional MTA if present (do not purge bsd-mailx — it can remove aide-common)"
apt-get purge -y postfix 2>/dev/null || true
apt-get autoremove -y

echo "==> Limits (core dumps)"
install -m 644 "$H/limits-ynov.conf" /etc/security/limits.d/99-ynov.conf

echo "==> login.defs (aging, umask, hash rounds)"
cp -a /etc/login.defs "/etc/login.defs.bak.ynov-$(date +%Y%m%d%H%M%S)" || true
sed -i 's/^PASS_MIN_DAYS.*/PASS_MIN_DAYS\t1/' /etc/login.defs
sed -i 's/^PASS_MAX_DAYS.*/PASS_MAX_DAYS\t90/' /etc/login.defs
sed -i 's/^#*PASS_MIN_DAYS.*/PASS_MIN_DAYS\t1/' /etc/login.defs
sed -i 's/^#*PASS_MAX_DAYS.*/PASS_MAX_DAYS\t90/' /etc/login.defs
sed -i 's/^UMASK.*/UMASK\t\t027/' /etc/login.defs
sed -i 's/^#*UMASK.*/UMASK\t\t027/' /etc/login.defs
if ! grep -q '^SHA_CRYPT_MIN_ROUNDS' /etc/login.defs; then
  echo 'SHA_CRYPT_MIN_ROUNDS 5000' >> /etc/login.defs
fi

echo "==> pwquality"
if ! grep -q '# ynov pwquality' /etc/security/pwquality.conf; then
  printf '\n# ynov pwquality\nminlen = 12\ndcredit = -1\nucredit = -1\nlcredit = -1\nocredit = -1\n' >> /etc/security/pwquality.conf
fi

echo "==> PAM (pwquality)"
pam-auth-update --package || true
if ! grep -q pam_pwquality /etc/pam.d/common-password; then
  python3 - <<'PY'
from pathlib import Path
p = Path("/etc/pam.d/common-password")
text = p.read_text()
if "pam_pwquality" in text:
    raise SystemExit(0)
lines = text.splitlines(True)
out = []
inserted = False
for line in lines:
    s = line.strip()
    if not inserted and s.startswith("password") and "pam_unix" in line:
        out.append("password requisite pam_pwquality.so retry=3\n")
        inserted = True
    out.append(line)
if inserted:
    p.write_text("".join(out))
else:
    raise SystemExit("Could not insert pam_pwquality before pam_unix")
PY
fi

echo "==> Banners (/etc/issue, /etc/issue.net)"
install -m 644 "$H/issue-ynov" /etc/issue
install -m 644 "$H/issue-ynov" /etc/issue.net

echo "==> Modprobe (protocols + USB storage)"
install -m 644 "$H/modprobe-99-ynov.conf" /etc/modprobe.d/99-ynov.conf

echo "==> Sysctl (/etc/sysctl.d/99-ynov.conf)"
install -m 644 "$H/sysctl-99-ynov.conf" /etc/sysctl.d/99-ynov.conf
sysctl --system

echo "==> auditd rules"
install -m 640 "$H/audit-50-ynov.rules" /etc/audit/rules.d/50-ynov.rules
augenrules --load
systemctl restart auditd

echo "==> sysstat"
if [[ -f /etc/default/sysstat ]]; then
  sed -i 's/ENABLED="false"/ENABLED="true"/' /etc/default/sysstat || true
fi
systemctl enable --now sysstat

echo "==> process accounting (acct)"
systemctl enable --now acct

echo "==> Lynis profile overlay + session timeout"
install -d /etc/lynis
install -m 644 "$H/lynis-custom.prf" /etc/lynis/custom.prf
install -m 644 "$H/profile-99-ynov-session-timeout.sh" /etc/profile.d/99-ynov-session-timeout.sh

echo "==> rkhunter (fix WEB_CMD, refresh signatures)"
if [[ -f /etc/rkhunter.conf ]]; then
  sed -i 's|^WEB_CMD=.*|WEB_CMD=/usr/bin/curl|' /etc/rkhunter.conf || true
fi
rkhunter --update || true
rkhunter --propupd || true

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

echo "==> AIDE (first init can take several minutes; Docker paths excluded)"
if ! grep -q '^!/var/lib/docker' /etc/aide/aide.conf 2>/dev/null; then
  printf '\n# ynov: exclude Docker/container layers\n!/var/lib/docker\n!/var/lib/containers\n' >> /etc/aide/aide.conf
fi
if [[ ! -f /var/lib/aide/aide.db ]]; then
  aideinit || true
fi

echo "==> PAM tmpdir (log out/in to apply)"
pam-auth-update --package || true

echo "Done. Re-run: sudo lynis audit system"
echo "Docker/cloud images: expect ~88–93 with custom.prf; 90+ is typical but not guaranteed."
