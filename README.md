# Money & Mindset Global

This repository contains a modern Angular frontend and NestJS backend.

## Run with Docker Compose

Create a local environment file and replace the example passwords with unique,
strong values:

```bash
cp .env.example .env
```

Set `ADMIN_EMAIL` to the address you will use on the Staff Portal and set
`ADMIN_PASSWORD` to its password. The administrator account is created in
PostgreSQL at backend startup. Then build and start the app:

```bash
docker compose up --build -d
```

Open `http://localhost:4200` and choose **Staff Portal**. The Angular app sends
API requests through the same-origin proxy, so sign-in does not depend on a
browser-side `localhost:3000` URL. Check `docker compose logs -f backend` if
sign-in fails. `401` means the email/password do not match; a database or API
connection failure is reported separately.

PostgreSQL stores the admin and authorized staff accounts. Existing authorized
users in `backend/data/authorized-users.json` are imported on startup. Article,
bulletin, material, and uploaded PDF content persists in the ignored
`backend/data/` directory.

The database and content volumes survive a normal stop:

```bash
docker compose down
```

To erase the PostgreSQL data, use `docker compose down -v`. This permanently
removes the database volume; the content in `backend/data/` is separate.

Never commit `.env` or real credentials.

## Run from source

For local development, start the database with `docker compose up db -d`, copy
`backend/.env.example` to `backend/.env`, and set the PostgreSQL and admin values
there. Then run the backend and frontend in separate terminals:

```bash
npm run start:backend
npm run start:frontend
```

The development server proxies `/api` to the backend at `http://localhost:3000`.

The primary administrator can add authorized authors under **Nexus Analytics ->
Settings**. Authorized authors can publish articles, bulletins, and PDFs, but
cannot manage other staff accounts.

The staff **Markets** workspace uses delayed Yahoo Finance quotes and refreshes
its cache every 60 seconds. **Portfolio** positions are entered by staff and
persisted with the content data; valuations use the current quote and USD/KES
rate, while cost basis is recorded in KES. **Analytics** summarizes those
positions, and **Reports** exports portfolio, content, and (for administrators)
M-Pesa payment records as CSV. M-Pesa payment monitoring is available under
**Payments**; initiating real checkout still requires the Daraja configuration
and public HTTPS callback described below.

## Premium materials, articles, and daily bulletins

Sign in to the Nexus admin page using `ADMIN_EMAIL` and `ADMIN_PASSWORD` to
publish paid PDF materials, free financial-track articles, and daily bulletins.
Materials, bulletins, articles, and uploaded PDFs are stored under `backend/data/`
by default; set `DATA_DIR` to change that location. This data is intentionally
excluded from Git.

The public Resources page displays published materials, articles, and bulletins,
and includes an investment-growth estimate calculator. Calculator results are
illustrative and do not account for fees, taxes, or inflation.

PDF checkout uses a one-time M-Pesa Daraja STK Push in KES. For sandbox testing,
configure the Daraja sandbox credentials in `backend/.env` and set
`MPESA_CALLBACK_URL` to a publicly reachable HTTPS URL ending in
`/api/payments/mpesa/callback` (use a secure tunnel for local development).
Payments cannot be tested end-to-end until Daraja can reach that callback.
Set `MPESA_ENV=production` only when using live credentials.

Administrators can manage Daraja keys under **Staff Portal -> Settings**. Before
saving keys, set `MPESA_CONFIG_ENCRYPTION_KEY` in the server environment to a
persistent 32-byte base64 key, generated with `openssl rand -base64 32`. Keep
this key backed up separately from `backend/data/site-content.json`; saved
credentials are encrypted at rest and cannot be recovered if this key is lost.

## Build

```bash
npm run build:frontend
npm run build:backend
```
