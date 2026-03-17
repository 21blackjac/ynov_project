# Advanced Cryptography in This Webapp

## What’s in place

### 1. **Password hashing: Argon2id**

- **Location:** `backend/src/utils/password.js`
- **Usage:** All new passwords are hashed with **Argon2id** (memory-hard, resistant to GPU/ASIC attacks). Existing **bcrypt** hashes are still accepted; on the next successful login the hash is upgraded to Argon2 and stored.
- **Options:** 64 MiB memory, time cost 3, parallelism 4 (tunable in `password.js`).
- **No config needed** — works with your current DB; no migration of existing passwords required.

### 2. **Encryption at rest (optional)**

- **Location:** `backend/src/utils/encrypt.js`
- **Algorithm:** **AES-256-GCM** (authenticated encryption).
- **Use case:** Encrypt sensitive fields before storing in the DB (e.g. `customer_address`, `customer_email`, `customer_name` in `orders`, or `email`/`name` in `users`). Decrypt when reading.
- **Requires:** A 32-byte (256-bit) key in `.env` as `ENCRYPTION_KEY` (64 hex characters).

#### Generate a key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Add to `backend/.env`:

```env
ENCRYPTION_KEY=your_64_character_hex_string_here
```

#### Using the helper

```js
const { encrypt, decrypt, isEncryptionEnabled } = require('../utils/encrypt');

// When saving (e.g. in checkout or user update)
const encryptedAddress = encrypt(value.address);

// When reading (e.g. when returning order detail)
const address = decrypt(order.customer_address);
```

- If `ENCRYPTION_KEY` is not set, `encrypt()` and `decrypt()` leave data unchanged so the app works without encryption.
- **Important:** If you add encryption for existing columns, you need a **one-time migration**: read each row, decrypt or treat as plaintext, re-encrypt with the new key, and write back. New rows use `encrypt()` on write and `decrypt()` on read.

### 3. **Already in place (unchanged)**

- **JWT:** Signed with `JWT_SECRET` (HMAC). For even stronger setup you could switch to RS256 (asymmetric) and keep the private key only on the server.
- **Password reset token:** Stored as SHA-256 hash; single use and expiry.
- **HTTPS:** When you deploy, use TLS so all traffic is encrypted in transit (no app-level change needed).

## Summary

| Feature            | Before     | After                          |
|--------------------|------------|--------------------------------|
| Password hashing   | bcrypt     | **Argon2id** (bcrypt still accepted) |
| Encryption at rest | —          | **Optional** AES-256-GCM via `encrypt.js` |
| In transit         | HTTPS (prod) | Unchanged                    |

You don’t have to use `encrypt.js`; the app runs without it. Use it only if you want to encrypt specific PII in the database and are ready to manage the key and migrations.
