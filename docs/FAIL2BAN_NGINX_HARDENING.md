# Fail2Ban Hardening (Nginx + API)

Use this on the Oracle host to auto-ban abusive IPs (sensitive path probing, auth brute force).

## 1) Install fail2ban

```bash
sudo apt update
sudo apt install -y fail2ban
```

## 2) Create filter for your API/auth abuse patterns

Create `/etc/fail2ban/filter.d/nginx-ynov-abuse.conf`:

```ini
[Definition]
# Match nginx access log entries for sensitive probes and brute-force auth hits.
failregex = ^<HOST> - .* "(GET|POST|HEAD) /(\.env|\.git|\.svn|\.hg|phpinfo\.php|backup|dump|config).*" (403|404|444) .*
            ^<HOST> - .* "POST /api/auth/(login|admin-login|forgot-password|reset-password|refresh) HTTP/.*" (401|403|404|429) .*
ignoreregex =
```

## 3) Enable jail

Create `/etc/fail2ban/jail.d/nginx-ynov-abuse.local`:

```ini
[nginx-ynov-abuse]
enabled = true
port = http,https
filter = nginx-ynov-abuse
logpath = /var/log/nginx/access.log
backend = auto
findtime = 10m
maxretry = 5
bantime = 72h

# Increase ban time for repeat offenders (same IP).
bantime.increment = true
bantime.factor = 2
bantime.maxtime = 4w
bantime.overalljails = true
```

## 4) Restart and verify

```bash
sudo systemctl restart fail2ban
sudo fail2ban-client status
sudo fail2ban-client status nginx-ynov-abuse
```

## 5) Helpful operations

```bash
# List current bans
sudo fail2ban-client status nginx-ynov-abuse

# Unban one IP
sudo fail2ban-client set nginx-ynov-abuse unbanip 1.2.3.4

# Follow fail2ban logs
sudo journalctl -u fail2ban -f
```

## 6) Optional: add recidive jail (cross-jail repeat offenders)

Create `/etc/fail2ban/jail.d/recidive.local`:

```ini
[recidive]
enabled = true
logpath = /var/log/fail2ban.log
backend = auto
findtime = 7d
maxretry = 5
bantime = 12w
```

## Notes

- Keep your nginx access log enabled for this to work.
- If your nginx runs in Docker and host log path differs, update `logpath`.
- The defaults above are intentionally strict (5 hits in 10 minutes).
- Ban duration now escalates automatically for repeat offenders.
- Tune these values if you see false positives from shared corporate/VPN IPs.
