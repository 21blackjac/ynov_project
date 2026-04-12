# Server hardening (Lynis)

Target: raise the **hardening index** without breaking **Docker**, **SSH**, or **nginx**.

## What the script does

| Area | Action |
|------|--------|
| Packages | `libpam-tmpdir`, `apt-listchanges`, `debsums`, `auditd` |
| Sysctl | `/etc/sysctl.d/99-ynov.conf` — skips `ip_forward` (Docker) |
| SSH | `/etc/ssh/sshd_config.d/99-ynov.conf` — no X11, `PermitRootLogin no`, limits |
| auditd | Enabled for ACCT-9628 |

## Apply (on the VM)

```bash
cd /path/to/ynov_project
chmod +x scripts/apply-hardening.sh
sudo ./scripts/apply-hardening.sh
sudo lynis audit system
```

Keep an open SSH session while testing; if `sshd -t` fails, the script removes the drop-in.

## Not automated (high impact / environment-specific)

- GRUB password (BOOT-5122) — often skipped on cloud VMs (serial console).
- Separate partitions for `/home`, `/tmp`, `/var` (FILE-6310) — needs reinstall or volume migration.
- SSH on non-22 (SSH-7408) — change Oracle NSG + client config if desired.
- Full sysctl profile — many keys conflict with **Docker**; our file avoids `net.ipv4.ip_forward`.

## After Oracle / IP changes

You use **Tailscale** (`100.x`) and public IP; firewall rules must allow your paths before tightening SSH.
