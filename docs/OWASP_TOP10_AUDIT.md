# OWASP Top 10 (2025) — Security Audit

This document assesses the **ynov_project** web application against the [OWASP Top 10:2025](https://owasp.org/Top10/). It covers the backend (Express/Node) and frontend (React/Vite).

---

## Summary

| OWASP 2025 | Category | Status | Notes |
|------------|----------|--------|-------|
| A01 | Broken Access Control | **OK** | Admin routes + **DB `is_admin` re-check**; ID validation on params |
| A02 | Security Misconfiguration | **Partial** | Helmet/CSP/HSTS, **hpp**; production env checks; CORS must be explicit in prod |
| A03 | Software Supply Chain Failures | **Check** | Run **`npm audit`** regularly; lockfiles + dependency review |
| A04 | Cryptographic Failures | **OK** | Argon2id/bcrypt; reset token hashed; JWT signed; TLS at reverse proxy |
| A05 | Injection | **OK** | Parameterized Knex queries; LIKE escaped |
| A06 | Insecure Design | **Partial** | Validation + transaction checkout; tune limits/CAPTCHA if abused |
| A07 | Authentication Failures | **OK** | Rate limits; **MFA mandatory for admin APIs**; **access JWT in httpOnly cookie** + refresh rotation |
| A08 | Software or Data Integrity Failures | **OK** | JWT verify; Clerk server verification; **CSRF** on cookie-backed mutating API |
| A09 | Security Logging & Alerting Failures | **Partial** | **Structured JSON logs (Pino)**; **append-only `audit_logs`** for admin product/user actions; ship logs + alerts in production |
| A10 | Mishandling of Exceptional Conditions | **Partial** | Central error handler returns generic message in prod; no fail-open auth paths identified |

**Out of Top 10 scope (still relevant):** **SSRF** — no server-side fetch to user-controlled URLs (N/A). **XSS** — React default escaping + CSP; keep dependencies patched.

---

## Implemented controls (this codebase)

| Control | Implementation |
|--------|------------------|
| Structured logging | **`pino`** + **`pino-http`** on the API; JSON to stdout; `req.log` in error handler; redact sensitive fields |
| Audit trail | MySQL table **`audit_logs`** (`actor_user_id`, `action`, `resource_type`, `resource_id`, `metadata`, `ip`, `user_agent`, `created_at`); written on admin **product** create/update/delete and **user** create/update/delete |
| Access token storage | Short-lived **access JWT** in **`httpOnly`** cookie (`path=/api`, `SameSite=Lax`, `Secure` in production); **opaque refresh** cookie unchanged |
| CSRF | **`GET /api/auth/csrf-token`** sets readable `csrf_token` cookie; mutating requests **except** session-establishing auth endpoints require **`X-CSRF-Token`** matching the cookie |
| Session refresh | **`POST /api/auth/refresh`** rotates refresh + sets new access cookie; frontend no longer stores JWT in memory |
| Admin MFA | **`requireAdmin`** checks DB for **`mfa_enabled` + `mfa_secret`**; override with **`ADMIN_MFA_REQUIRED=false`** only in emergencies |

**Operational (not in code):** Log shipping (e.g. CloudWatch, Datadog, ELK), alerts on 5xx/401 spikes, **manual DB backups**, and **incident response runbooks** remain the operator’s responsibility (see ISO 27001 / org procedures).

---

## A01:2025 — Broken Access Control

**Status: OK**

- Admin routes use `requireAuth` + `requireAdmin` with **`is_admin` re-read from MySQL**.
- Order/user detail routes are admin-only; product IDs validated as integers; Knex parameterizes queries.

---

## A02:2025 — Security Misconfiguration

**Status: Partial**

- Helmet (CSP, HSTS in prod), `hpp`, body size limits, `x-powered-by` disabled.
- **Production:** process exits if `CORS_ORIGIN` missing/`*` or `JWT_SECRET` is shorter than 64 characters.
- **Risk:** Mis-set env on a host bypasses app checks if `NODE_ENV` is not `production` (always set `NODE_ENV=production` behind nginx).

---

## A03:2025 — Software Supply Chain Failures

**Status: Check**

- Run **`npm audit`** / **`npm audit fix`** in `backend/` and `frontend/` regularly; consider Dependabot or similar.

---

## A04:2025 — Cryptographic Failures

**Status: OK**

- Passwords: Argon2id (+ bcrypt legacy); reset token SHA-256 in DB.
- JWT signed with `JWT_SECRET`; access token in **httpOnly** cookie reduces XSS exfiltration vs `localStorage`.
- HTTPS: terminate TLS at nginx; HSTS in Helmet when `NODE_ENV=production`.

---

## A05:2025 — Injection

**Status: OK**

- Knex parameterized queries; `escapeLike()` for search patterns.

---

## A06:2025 — Insecure Design

**Status: Partial**

- Checkout uses transactions and stock checks; generic forgot-password response.
- **Recommendation:** CAPTCHA on contact if automated abuse appears.

---

## A07:2025 — Authentication Failures

**Status: OK**

- Login/admin-login rate limits; MFA (TOTP + backup codes). **Admin API routes** require **`mfa_enabled` + `mfa_secret`** unless `ADMIN_MFA_REQUIRED=false` (emergency only).
- **Access JWT** delivered via **httpOnly cookie**; refresh token opaque + **httpOnly**; **CSRF** on state-changing API calls when cookies are sent.

---

## A08:2025 — Software or Data Integrity Failures

**Status: OK**

- `jwt.verify` for access tokens; Clerk `verifyToken` for OAuth.
- **CSRF** mitigates cross-site misuse of cookie-based sessions on mutating methods.

---

## A09:2025 — Security Logging & Alerting Failures

**Status: Partial**

- **Pino** JSON logs with request correlation via `pino-http` / `req.id`.
- **Audit** rows for sensitive admin actions (products, users).
- **Recommendation:** Forward logs to a SIEM; alert on error rate, auth anomalies, and repeated 403/CSRF failures.

---

## A10:2025 — Mishandling of Exceptional Conditions

**Status: Partial**

- Global handler logs errors; production clients get generic **500** message.
- **Recommendation:** Map known DB/driver errors to safe responses; avoid leaking internals in non-prod logs sent to clients.

---

## Frontend (brief)

- **XSS:** No `dangerouslySetInnerHTML` for user HTML; React text escaping + CSP.
- **Tokens:** Access JWT **not** in JavaScript; `credentials: 'include'` for API calls.
- **CSRF:** Client obtains token via **`/api/auth/csrf-token`** before mutating requests.

---

## Quick checklist for production

| Item | Notes |
|------|--------|
| `CORS_ORIGIN` exact origin(s) | Enforced at startup when `NODE_ENV=production` |
| Strong `JWT_SECRET` (≥64 chars) | Enforced in production |
| `npm audit` | Run regularly |
| HTTPS + HSTS | **nginx** + Helmet |
| Structured logs | **Pino** — aggregate in your platform |
| Admin audit | **`audit_logs`** table + migration |
| httpOnly access JWT + CSRF | **Enabled** in current API |
| DB backups / incident playbooks | **Operator / org** — not automated in repo |

---

## Roadmap (optional hardening)

- Per-role JWT claims or shorter JWT TTL for admins only.
- Central schema validation (e.g. Zod) on routers.
- Read replicas / backup verification for RTO/RPO targets.

---

*Audit based on **OWASP Top 10:2025**. Codebase reviewed: backend (Express, auth, products, users, orders, checkout, contact, admin), frontend (API client, React app).*
