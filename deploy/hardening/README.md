# Server hardening (Lynis)

Target: raise the **hardening index** toward **~90** without breaking **Docker**, **SSH**, or **nginx**. Exact score depends on the Lynis profile and what the image already ships.

## What the script does

| Area | Action |
|------|--------|
| Packages | `curl`, **`dma`** (tiny MTA so `aide-common` / `bsd-mailx` stay healthy without **postfix**), `libpam-tmpdir`, `apt-listchanges`, `debsums`, `libpam-pwquality`, `auditd`, `sysstat`, `acct`, `ansible-core`, `rkhunter`, `chkrootkit`, `aide` (+ `apt-listbugs` / `apt-show-versions` when available). Rootkit tools use `--no-install-recommends` to avoid pulling **postfix**; any leftover **postfix** is purged after **dma** is installed. |
| Lynis profile | `/etc/lynis/custom.prf` — skips **KRNL-6000** keys that **Docker** must keep (`ip_forward`, `modules_disabled`, `rp_filter` mismatch) and **AUTH-9262** when **pam_pwquality** is used |
| Shell | `/etc/profile.d/99-ynov-session-timeout.sh` — `TMOUT` for idle logout |
| Limits | `/etc/security/limits.d/99-ynov.conf` — disable core dumps |
| Accounts | `/etc/login.defs` — min/max password age, umask 027, `SHA_CRYPT_MIN_ROUNDS` |
| PAM | `pam_pwquality` + `/etc/security/pwquality.conf` tweaks |
| Banners | `/etc/issue`, `/etc/issue.net` — legal notice (BANN-7126 / BANN-7130) |
| SSH | `/etc/ssh/sshd_config.d/99-ynov.conf` — `Banner`, no X11, `PermitRootLogin no`, limits |
| Sysctl | `/etc/sysctl.d/99-ynov.conf` — skips `ip_forward` (Docker) |
| auditd | `/etc/audit/rules.d/50-ynov.rules` — non-empty ruleset (ACCT-9630) |
| Accounting | `sysstat`, `acct` |
| Integrity | AIDE first DB via `aideinit` (Docker paths excluded) |
| Malware | `rkhunter` (update + propupd), `chkrootkit` |
| Kernel modules | `/etc/modprobe.d/99-ynov.conf` — noop uncommon protocols; disable `usb-storage` |

## Apply (on the VM)

```bash
cd /path/to/ynov_project
chmod +x scripts/apply-hardening.sh
sudo ./scripts/apply-hardening.sh
sudo lynis audit system
```

Keep an open SSH session while testing; if `sshd -t` fails, the script removes the drop-in.

**First AIDE run** can take several minutes. **rkhunter** needs outbound HTTP for `--update`.

## Not automated (high impact / environment-specific)

- GRUB password (BOOT-5122) — often skipped on cloud VMs (serial console).
- Separate partitions for `/home`, `/tmp`, `/var` (FILE-6310) — needs reinstall or volume migration.
- SSH on non-22 (SSH-7408) — change Oracle NSG + client config if desired.
- Full sysctl profile — many keys conflict with **Docker**; our file avoids `net.ipv4.ip_forward`.

## Reversing USB storage blacklist

If you ever need a USB disk on this host, remove or comment the `usb-storage` line in `/etc/modprobe.d/99-ynov.conf` and reboot (or `modprobe usb-storage` after unloading the blacklist).

## After Oracle / IP changes

You use **Tailscale** (`100.x`) and public IP; firewall rules must allow your paths before tightening SSH.
