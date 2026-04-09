# Ynov Project — E‑commerce & Admin Dashboard

Full-stack web application for **selling web development packs** (sites vitrines, e‑commerce, landing pages, etc.). It includes a public storefront, shopping cart, checkout, and a protected admin area with dashboard, product/user/order management, and analytics charts.

---

## Table of contents

- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Features](#features)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Running the app](#running-the-app)
- [Database migrations & seeds](#database-migrations--seeds)
- [API overview](#api-overview)
- [Frontend routes](#frontend-routes)
- [Admin access](#admin-access)
- [Data protection & compliance](#data-protection--compliance)

---

## Tech stack

| Layer    | Technologies |
|----------|--------------|
| **Frontend** | React 19, TypeScript, Vite 7, React Router 7, Recharts |
| **Backend**  | Node.js, Express, Knex.js |
| **Database** | MySQL (via `mysql2`) |
| **Auth**     | JWT + refresh cookie, optional TOTP MFA, optional Clerk (OAuth), admin login, password reset (nodemailer) |

---

## Project structure

```
ynov_project/
├── frontend/                 # React SPA
│   ├── src/
│   │   ├── api/              # API client, products, orders, auth, stats, etc.
│   │   ├── components/       # ProductForm, UserForm, etc.
│   │   ├── context/          # AuthContext, CartContext
│   │   ├── pages/            # All route pages (store, cart, checkout, admin, etc.)
│   │   ├── App.tsx
│   │   ├── App.css
│   │   └── main.tsx
│   ├── index.html
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── routes/           # auth, products, users, orders, checkout, contact, admin
│   │   ├── middleware/       # auth (JWT, requireAdmin)
│   │   ├── db.js             # Knex MySQL connection
│   │   └── index.js          # Express app entry
│   ├── migrations/           # Knex migrations (users, products, orders, order_items, contacts, etc.)
│   ├── seeds/
│   │   └── 01_products.js    # Web dev pack products
│   ├── knexfile.js
│   └── package.json
└── README.md
```

---

## Features

### Public

- **Store** — Product list and detail (web development packs: site vitrine, e‑commerce, landing page, refonte, blog/CMS, portfolio, maintenance, formation, audit SEO, intégration API, PWA).
- **Cart** — Add/remove items, persist in context, cart page.
- **Checkout** — Order submission with customer details; creates order and order items, updates product stock.
- **Services** — Static/services page.
- **Contact** — Contact form; submissions are stored in `contacts` and an email is sent to you when SMTP is configured (`CONTACT_NOTIFY_EMAIL` or same inbox as `SMTP_USER` / `MAIL_FROM`).
- **Auth** — Register, login (JWT + refresh), forgot password, reset password; optional Clerk OAuth (Google, etc.) if configured.
- **MFA (TOTP)** — Optional 2-step login with authenticator app code (user + admin flows), with setup/enable/disable from profile.
- **Profile** — Authenticated user profile (when logged in), including MFA management.

### Admin (protected, `is_admin` required)

- **Dashboard** (`/admin/dashboard`) — KPI cards (revenue, orders, users, products), revenue-over-time chart (Recharts), orders-by-status pie chart, recent orders list. Data from `GET /api/admin/stats`.
- **Products** (`/admin/products`) — List, create, edit, delete products.
- **Orders** (`/admin/orders`) — List orders, view order detail and line items.
- **Users** (`/admin/users`) — List, create, edit, delete users; set admin flag.
- **Admin login** — Dedicated `/admin/login` for admin users (same JWT auth, different entry point).

---

## Prerequisites

- **Node.js** (v18+ recommended)
- **MySQL** (server running, database created)
- **npm** (or yarn/pnpm)

---

## Setup

1. **Clone and install dependencies**

   ```bash
   cd ynov_project
   npm install
   cd frontend && npm install
   cd ../backend && npm install
   ```

2. **Create MySQL database**

   ```sql
   CREATE DATABASE ecommerce CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. **Configure environment**  
   Copy the example env files and fill in your values (see [Environment variables](#environment-variables)):

   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
   - Edit `backend/.env` and `frontend/.env` with your values (never commit `.env` to Git).

4. **Run migrations and seeds**

   ```bash
   cd backend
   npx knex migrate:latest
   npx knex seed:run
   ```

5. **Start backend and frontend** (see [Running the app](#running-the-app)).

---

## Environment variables

### Backend (`backend/.env`)

| Variable           | Description                    | Example                    |
|--------------------|--------------------------------|----------------------------|
| `PORT`             | API server port                | `4000`                     |
| `MYSQL_HOST`       | MySQL host                     | `localhost`                |
| `MYSQL_PORT`       | MySQL port                     | `3306`                     |
| `MYSQL_USER`       | MySQL user                     | `root`                     |
| `MYSQL_PASSWORD`   | MySQL password                 | (your password)            |
| `MYSQL_DATABASE`   | Database name                  | `ecommerce`                |
| `JWT_SECRET`       | Secret for signing JWT tokens | (long random string)       |
| `JWT_EXPIRES_IN`   | Optional; JWT lifetime (`jsonwebtoken` `expiresIn`, e.g. `12h`, `24h`, `7d`) | `24h` (default if unset) |
| `MFA_ISSUER`       | Optional; issuer label shown in authenticator app | `Ynov Shop` |
| `CORS_ORIGIN`      | Allowed frontend origin(s)     | `http://localhost:5173`    |
| `CLERK_SECRET_KEY` | Optional; for Clerk OAuth      | `sk_test_...`              |
| SMTP (optional)    | Password reset, order confirmation, contact notifications | `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `CONTACT_NOTIFY_EMAIL` (optional), etc. |

### Frontend (`frontend/.env`)

| Variable                   | Description              | Example                         |
|----------------------------|--------------------------|---------------------------------|
| `VITE_API_BASE_URL`        | Backend API base URL     | `http://localhost:4000/api`    |
| `VITE_CLERK_PUBLISHABLE_KEY` | Optional; for Clerk UI | `pk_test_...`                   |

Use a `.env.example` in each folder (without secrets) and keep `.env` out of version control.

---

## Running the app

**Backend**

```bash
cd backend
npm run dev
```

Runs with nodemon on `http://localhost:4000` (or your `PORT`). Health: `GET http://localhost:4000/health`.

**Frontend**

```bash
cd frontend
npm run dev
```

Vite dev server runs at `http://localhost:5173`. Ensure `VITE_API_BASE_URL` points to the backend (e.g. `http://localhost:4000/api`).

Open the frontend URL in the browser; use the store, cart, checkout, and (after creating an admin user) the admin section.

---

## Database migrations & seeds

- **Migrations** (Knex): create/update tables (`users`, `products`, `orders`, `order_items`, `contacts`, password reset, Clerk id, MFA columns, etc.).

  ```bash
  cd backend
  npx knex migrate:latest
  npx knex migrate:rollback   # if needed
  ```

- **Seeds**: fill `products` with web dev packs (and clear `order_items` / `orders` for a clean state).

  ```bash
  npx knex seed:run
  ```

Seeds are in `backend/seeds/01_products.js`. Edit that file to add or change products.

---

## API overview

Base URL: `http://localhost:4000/api` (or your `VITE_API_BASE_URL`).

| Method | Endpoint            | Auth       | Description                    |
|--------|---------------------|------------|--------------------------------|
| GET    | `/status`           | —          | API + DB status                |
| POST   | `/auth/register`    | —          | Register                       |
| POST   | `/auth/login`       | —          | Login (JWT) or MFA challenge (`mfaRequired`, `mfaToken`) |
| POST   | `/auth/login/mfa`   | —          | Validate user TOTP code and complete login |
| POST   | `/auth/admin-login` | —          | Admin login (JWT) or MFA challenge |
| POST   | `/auth/admin-login/mfa` | —      | Validate admin TOTP code and complete login |
| GET    | `/auth/mfa/status`  | user       | Get MFA enabled/disabled status |
| POST   | `/auth/mfa/setup`   | user       | Generate temporary TOTP secret + otpauth URL |
| POST   | `/auth/mfa/enable`  | user       | Enable MFA by validating first code |
| POST   | `/auth/mfa/disable` | user       | Disable MFA by validating current code |
| POST   | `/auth/forgot-password` | —      | Request reset email            |
| POST   | `/auth/reset-password`  | —      | Reset password with token     |
| POST   | `/auth/clerk-login` | —          | Clerk OAuth callback (body: token) |
| GET    | `/products`         | optional   | List products (query: page, pageSize, search) |
| GET    | `/products/:id`     | —          | Product detail                 |
| GET    | `/orders`           | admin      | List orders (paginated)        |
| GET    | `/orders/:id`       | admin      | Order detail + items           |
| POST   | `/checkout`         | —          | Create order (body: items, customer info) |
| POST   | `/contact`          | —          | Submit contact form            |
| GET    | `/admin/stats`      | admin      | Dashboard stats (totals, revenue by day, orders by status) |
| CRUD   | `/products` (admin) | admin      | Create/update/delete products  |
| CRUD   | `/users`            | admin      | List/create/update/delete users |

Protected routes send `Authorization: Bearer <token>` (JWT from login or Clerk).

---

## Frontend routes

| Path                | Description                    |
|---------------------|--------------------------------|
| `/`                 | Product list (store)           |
| `/product/:id`      | Product detail                 |
| `/cart`             | Cart                           |
| `/checkout`         | Checkout                       |
| `/login`            | Login                          |
| `/register`         | Register                       |
| `/forgot-password`  | Forgot password                |
| `/reset-password`   | Reset password                 |
| `/profile`          | User profile (protected)       |
| `/services`         | Services page                  |
| `/contact`          | Contact form                   |
| `/admin/login`      | Admin login                    |
| `/admin`            | Redirects to `/admin/dashboard`|
| `/admin/dashboard`  | Admin dashboard (protected)    |
| `/admin/products`   | Admin products (protected)    |
| `/admin/orders`     | Admin orders (protected)       |
| `/admin/users`      | Admin users (protected)        |

---

## Data protection & compliance

The project includes technical and documentation measures aligned with **Morocco Law 09-08**, the **GDPR** (where applicable), and **ISO/IEC 27001** security themes (not a substitute for certification or legal advice):

- **Privacy policy** (`/privacy`) and **legal notice** (`/legal`, linked in the footer) — update company details before production.
- **Consent** for registration, checkout, and contact; optional `privacy_consent_at` on users (migration).
- **Data subject rights**: JSON export (`GET /api/auth/me/data-export`) and account deletion with anonymization (`POST /api/auth/me/delete-account`) for non-admin users.
- **Strong authentication**: optional TOTP MFA for user and admin login (`/auth/login` and `/auth/admin-login` challenge flow).
- **Docs**: `docs/CONFORMITE_09_08_RGPD_ISO27001.md`, `docs/REGISTRE_TRAITEMENTS.md`, `docs/ISO27001_MESURES_TECHNIQUES.md`.

Run **`npx knex migrate:latest`** in `backend/` after pulling to apply new columns (`privacy_consent_at`, `mfa_enabled`, `mfa_secret`, `mfa_temp_secret`).

---

## Admin access

1. **Create an admin user**  
   Register via `/register`, then in the database set `is_admin = 1` for that user (or use an existing admin user).

2. **Log in**  
   Use normal login or admin login; if MFA is enabled on the account, a second TOTP code step is required before session issuance. The app checks `user.is_admin` and shows the admin links (Dashboard, Admin produits, Commandes, Utilisateurs).

3. **Dashboard**  
   Visit `/admin/dashboard` to see stats, revenue chart, orders-by-status chart, and recent orders. Data is loaded from `GET /api/admin/stats` and from the orders list API.

---

## Publishing on GitHub (public repo)

Before pushing to a **public** repository:

1. **Never commit secrets**  
   Ensure `.env` (and `.env.local`, etc.) are not tracked. This repo includes a root `.gitignore` and per-folder ignores. Run:
   ```bash
   git status
   ```
   and confirm that `backend/.env` and `frontend/.env` do **not** appear. If they were ever committed, remove them from history (e.g. `git filter-branch` or BFG) and rotate all secrets (JWT, DB password, Clerk keys, SMTP).

2. **Use `.env.example` only**  
   The repo includes `backend/.env.example` and `frontend/.env.example` with placeholder variable names and no real values. New clones copy these to `.env` locally.

3. **Production values**  
   Do not put production URLs, database connection strings, or API keys in the README or code. Keep them in environment variables or a secure secrets manager.

4. **Optional**  
   Add a short **License** file (e.g. MIT) if you want to clarify reuse. Consider disabling force-push and protecting the default branch in GitHub repo settings.

---

## Build & production

**Frontend**

```bash
cd frontend
npm run build
```

Output in `frontend/dist`. Serve with any static host; set `VITE_API_BASE_URL` to your production API URL.

**Backend**

```bash
cd backend
npm start
```

Use a process manager (e.g. PM2) and HTTPS in production. Set `NODE_ENV=production`, restrict `CORS_ORIGIN`, and use strong `JWT_SECRET` and DB credentials.

**Docker + nginx + Let’s Encrypt** (e.g. `ytechspace.duckdns.org`): full steps in **[docs/TLS_LETS_ENCRYPT.md](docs/TLS_LETS_ENCRYPT.md)** — open **80/443**, DNS **A** to the server, `mkdir -p acme-webroot certs`, run `./scripts/gen-selfsigned-cert-ytechspace.sh` once if nginx needs placeholder certs, `docker compose up -d`, then `export LE_EMAIL=...` and `./scripts/letsencrypt-certonly.sh`. Renewal: `./scripts/letsencrypt-renew.sh`.

---

## License

Private / educational project. Adjust as needed for your use.
