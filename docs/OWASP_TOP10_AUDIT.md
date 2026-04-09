# OWASP Top 10 (2021) — Security Audit

This document assesses the **ynov_project** web application against the [OWASP Top 10 2021](https://owasp.org/Top10/). It covers both the backend (Express/Node) and frontend (React/Vite).

---

## Summary

| OWASP 2021 | Category | Status | Notes |
|------------|----------|--------|--------|
| A01 | Broken Access Control | **OK** | Admin routes + **DB `is_admin` re-check**; ID validation on params |
| A02 | Cryptographic Failures | **OK** | Passwords Argon2id (+ bcrypt legacy); reset token hashed (SHA-256); JWT signed |
| A03 | Injection | **OK** | Parameterized queries (Knex); LIKE search escaped |
| A04 | Insecure Design | **Partial** | Good validation; a few design gaps (see below) |
| A05 | Security Misconfiguration | **Partial** | Helmet/CSP/HSTS, **hpp**; CORS and env need care in prod |
| A06 | Vulnerable and Outdated Components | **Check** | Run `npm audit` regularly |
| A07 | Identification and Authentication Failures | **OK** | Rate limiting, Argon2/bcrypt, optional MFA TOTP, secure reset flow |
| A08 | Software and Data Integrity Failures | **OK** | JWT verification; no unsigned deserialization |
| A09 | Security Logging and Monitoring Failures | **Gaps** | No structured audit log; minimal monitoring |
| A10 | Server-Side Request Forgery (SSRF) | **N/A** | No server-side fetch of user-controlled URLs |

---

## A01:2021 — Broken Access Control

**Status: OK**

- **Admin routes** (`/api/orders`, `/api/users`, `/api/admin/stats`, products write) use `requireAuth` + `requireAdmin`; **`requireAdmin` re-reads `is_admin` from MySQL** so demoted admins lose access immediately and JWT `is_admin` alone is not sufficient.
- **Order and user detail** (`GET /orders/:id`, `GET /users/:id`) are admin-only; no object-level access for regular users (they cannot list or read others’ orders via API).
- **Product IDs** in checkout and product routes are validated as integers; Knex uses parameterized queries, so no IDOR via injection.
- **JWT** carries `id`, `email`, `is_admin`; admin flag is enforced server-side on every protected admin route.

**Recommendation:** Ensure the frontend never exposes admin-only links or data to non-admin users (defense in depth). Backend already enforces.

---

## A02:2021 — Cryptographic Failures

**Status: OK**

- **Passwords:** Stored with **Argon2id** for new accounts; legacy **bcrypt** hashes still verified and can be upgraded on login. Never logged or returned in API responses. `PUBLIC_FIELDS` and auth responses exclude `password_hash`.
- **Password reset:** Token is **SHA-256 hashed** before storage; raw token sent only once by email; expiry (1 hour) enforced.
- **JWT:** Signed with `JWT_SECRET`; verified with `jwt.verify()`; expiry from `JWT_EXPIRES_IN` (default **24h**). Secret must be strong and kept in env (not in code).
- **HTTPS:** Not enforced in code; HSTS enabled in production via Helmet. Ensure TLS is used in production.

**Recommendation:** In production, use a strong `JWT_SECRET` (enforced: **≥64 characters** at startup). Consider shorter JWT expiry for admin (e.g. 1d) and refresh tokens for long-lived sessions.

---

## A03:2021 — Injection

**Status: OK**

- **SQL:** All DB access uses **Knex**; queries are parameterized. No concatenation of user input into raw SQL. `db.raw('SELECT 1')` and `DATE(created_at)` use no user input.
- **LIKE search:** Product and user search use **`escapeLike()`** so `%` and `_` are escaped, reducing LIKE wildcard abuse. The escaped string is passed as a single parameter to Knex.
- **No NoSQL/OS/command injection:** No eval of user input; no shell execution.

**Recommendation:** Keep using parameterized queries and escapeLike for any future search/filter that uses LIKE.

---

## A04:2021 — Insecure Design

**Status: Partial**

**Good:**

- Checkout validates items, quantities, and stock in a transaction; no negative quantities or invalid product IDs.
- Contact and checkout payloads validated (types, lengths, format); invalid input rejected with 400.
- Admin login separated from normal login; admins cannot use standard login (403), reducing credential stuffing surface.
- Forgot-password response is generic (no user enumeration).

**Input validation (addressed):**

- **Max lengths** enforced to match DB and prevent DoS/overflow: email/name 255; address 1024; contact message 50k; product name 255, description 65k, image_url 1024; reset token 500 chars.
- **Search** (users, products): trimmed and capped at 200 chars before LIKE.
- **Checkout:** items array capped at 100; quantity per line capped at 9999; name/email/address max lengths enforced.
- **Auth:** name max 255; password max 72 (bcrypt/Argon2 limit); token (reset) max 500.

**Addressed in code:**

- **`POST /contact`:** Dedicated limiter — **15 requests / 15 min / IP** (in addition to global `/api` limit).
- **`POST /checkout`:** Dedicated limiter — **30 requests / 15 min / IP** (in addition to global `/api` limit).

**Remaining design notes:**

- Tune limits per traffic; consider CAPTCHA on contact if abuse persists.

---

## A05:2021 — Security Misconfiguration

**Status: Partial**

**Good:**

- **Helmet** in use: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, HSTS in production.
- **`x-powered-by`** disabled.
- **CORS** configurable via `CORS_ORIGIN`; when set, only listed origins allowed; credentials supported for cookie use if needed.
- **Body size** limited (`express.json({ limit: '100kb' })`).
- **HTTP Parameter Pollution:** **`hpp`** middleware after JSON parsing reduces duplicate-parameter ambiguity on `req.query` / `req.body`.
- **Environment:** Secrets (JWT, DB, Clerk) read from env; no hardcoded secrets in code.

**Risks:**

- If **`CORS_ORIGIN`** is not set, CORS allows `*` (all origins). In production, always set `CORS_ORIGIN` to the exact frontend origin(s).
- **Error messages** in production hide details (generic “Internal server error”); stack traces not sent to client. Ensure logging/monitoring is in place (see A09).
- **Debug/stack traces:** Do not enable in production; keep `NODE_ENV=production`.

**Implemented:** On startup, when `NODE_ENV=production`, the process **exits** if `CORS_ORIGIN` is missing, empty, or contains `*`, or if `JWT_SECRET` is missing or shorter than **64** characters.

---

## A06:2021 — Vulnerable and Outdated Components

**Status: Check**

- Dependencies are not audited in this review. **Outdated or vulnerable packages** (e.g. in `express`, `knex`, `jsonwebtoken`, `bcrypt`, `react`, `vite`) can lead to known exploits.

**Recommendation:**

- Run **`npm audit`** (and `npm audit fix` where safe) in both `frontend` and `backend` regularly.
- Track and update dependencies; consider Dependabot or similar.
- After any major dependency upgrade, re-run tests and a quick security smoke check.

---

## A07:2021 — Identification and Authentication Failures

**Status: OK**

- **Login:** Rate-limited (10 attempts per 15 min); generic error message (“Invalid credentials”); Argon2/bcrypt for verification.
- **Admin login:** Stricter limit (5 per 15 min); non-admins rejected with 403; same secure password check.
- **MFA (TOTP):** Optional second factor for user/admin login; when enabled, `/auth/login` and `/auth/admin-login` return an MFA challenge, then `/auth/login/mfa` or `/auth/admin-login/mfa` validates a 6-digit code before issuing session tokens.
- **MFA lifecycle:** Authenticated user can setup/enable/disable from profile via `/auth/mfa/setup`, `/auth/mfa/enable`, `/auth/mfa/disable`; status exposed by `/auth/mfa/status`.
- **Registration:** Email/password/name validated; password length 6–72 (bcrypt/Argon2 limit); Argon2id hashing for new users; duplicate email returns 409.
- **Password reset:** Cryptographically random token; hashed before storage; single use and expiry; generic message to avoid user enumeration.
- **JWT:** Verified on every protected route; invalid/expired tokens get 401. No password in JWT payload.
- **Clerk (OAuth):** Session token verified with Clerk secret; local user created/updated; JWT issued only after verification.

**Recommendation:** Consider account lockout after N failed logins (e.g. 5) for a cooldown period, in addition to rate limiting.

---

## A08:2021 — Software and Data Integrity Failures

**Status: OK**

- **JWT:** Signature verified with `jwt.verify()`; no “none” algorithm or key confusion; secret from env.
- **Clerk:** Server-side verification with `verifyToken()` and `CLERK_SECRET_KEY`; no trust of client-only data for auth.
- **No deserialization** of untrusted data (no `eval`, unsafe `JSON.parse` of user-controlled input in sensitive paths). JSON body is parsed for API input; validation is applied before use.
- **Integrity of dependencies:** Not verified in this audit; see A06.

---

## A09:2021 — Security Logging and Monitoring Failures

**Status: Gaps**

**Current state:**

- **Error handler** logs errors with `console.error(err)`; production responses are generic.
- **Admin login** logs a warning when a non-admin tries admin login (`console.warn(...)`).
- No **structured audit log** (e.g. who created/updated/deleted which product or user, or when orders are listed).
- No **alerting** or **monitoring** (failed logins, spikes, 5xx rates) visible in the codebase.

**Risks:**

- Hard to detect abuse (e.g. brute force, mass contact spam, or inventory abuse) without logs and metrics.
- No audit trail for admin actions (compliance or forensics).

**Recommendation:**

- Add **structured logging** (e.g. JSON) with request id, user id (if any), route, status, and duration.
- Log **security-relevant events**: failed login, admin login attempt (success/failure), password reset request, admin create/update/delete on products/users.
- In production, send logs to a central system (e.g. CloudWatch, Datadog, ELK) and set up **alerts** on repeated 401/403, 5xx, or unusual traffic.

---

## A10:2021 — Server-Side Request Forgery (SSRF)

**Status: N/A**

- The app does **not** issue server-side HTTP/HTTPS requests to URLs derived from user input (e.g. no “fetch URL” or “webhook URL” from the client). Contact form and checkout do not trigger outbound requests to user-controlled hosts.
- **Email** (password reset) is sent to addresses from the DB (post signup/reset flow), not from arbitrary client input as a “URL” target. No SSRF vector identified.

**Recommendation:** If you later add features that fetch URLs (e.g. thumbnails, webhooks), validate and allowlist schemes and hosts and avoid sending internal secrets to user-controlled destinations.

---

## Frontend (brief)

- **XSS:** No `dangerouslySetInnerHTML` or `innerHTML` found; React escapes text by default. User-controlled content (e.g. product names, descriptions) is rendered as text, which reduces XSS risk.
- **Sensitive data:** JWT is stored in **localStorage**. If the site is vulnerable to XSS later (e.g. via a vulnerable dependency), the token could be stolen. Mitigations: keep CSP strict, avoid risky dependencies, consider httpOnly cookies for tokens if you move to cookie-based auth.
- **CSRF:** State-changing operations use **JSON + `Authorization: Bearer`**. No cookie-based session for API auth, so classic form-based CSRF is less of an issue. CORS should be restricted in production to the frontend origin.

---

## Quick checklist for production

| Item | Status | Notes |
|------|--------|--------|
| `CORS_ORIGIN` exact origin(s), not `*` | **Enforced in prod** | `backend/src/index.js` exits on empty / `*` when `NODE_ENV=production`. Docker Compose example sets `https://ytechspace.duckdns.org`. |
| Strong random `JWT_SECRET` | **Enforced in prod** | Minimum **64 characters** at startup in production; rotate by issuing new secret and forcing re-login (no key rotation built-in). |
| `npm audit` / `npm audit fix` | **Manual** | Run regularly in `backend/` and `frontend/`; track Dependabot or similar. |
| HTTPS + HSTS | **When using repo nginx** | `nginx/default.conf`: TLS on 443 + `Strict-Transport-Security`. Terminate TLS at proxy; backend behind Docker network. |
| Rate limit contact + checkout + payments | **In code** | Global `/api`: **100**/15min/IP; `POST /contact`: 15/15min; `POST /checkout`: 30/15min; `POST /payments/create-intent`: **20/min**; login/admin still have route-specific limits. |
| Structured logging + admin audit log | **Open** | Still `console` only; add JSON logs + security event stream when you deploy. |
| Startup env validation | **In code** | See `assertProductionSafeConfig()` in `backend/src/index.js`. |

**Production note:** With `NODE_ENV=production`, Express uses `trust proxy` (1 hop) so per-IP rate limits see the real client behind nginx.

---

## Roadmap (common “enterprise auth” advice — not in this repo yet)

- **Access JWT + refresh in httpOnly cookie:** Removes tokens from `localStorage` and enables server-side revocation; requires **CSRF protection** for cookie-using endpoints, `credentials: true` + strict CORS, and frontend changes.
- **Central validation (e.g. Zod):** Apply incrementally per router; Knex already parameterizes SQL — priority is consistency and catching bad shapes early.
- **Structured logging (e.g. pino):** Replace ad-hoc `console` for production forensics and alerts.

**Not recommended here:** `express-mongo-sanitize` targets MongoDB; this stack uses **MySQL**. **`xss-clean`** is largely unmaintained; rely on **React escaping**, **CSP**, and **input validation** instead.

---

*Audit based on OWASP Top 10 2021. Codebase reviewed: backend (Express, auth, products, users, orders, checkout, contact, admin), frontend (API client, no raw HTML).*
