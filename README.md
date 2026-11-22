# Money & Mindset Global

This repository contains a modern Angular frontend and NestJS backend.

## Run locally

Install dependencies from the repository root:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

Configure the backend before starting it:

```bash
cp backend/.env.example backend/.env
```

Set a private admin email and strong password in `backend/.env`. The same file
contains the optional M-Pesa Daraja sandbox/production settings. Never commit
`backend/.env` or real credentials.

The public **Login** button opens the Nexus staff sign-in page. The primary
administrator can add authorized authors under **Nexus Analytics -> Settings**.
Authorized authors receive the same blog and PDF publishing permissions as the
admin, except they cannot manage other staff accounts.

Start the backend:

```bash
npm run start:backend
```

Start the Angular frontend in another terminal:

```bash
npm run start:frontend
```

The frontend runs on `http://localhost:4200` and the API on `http://localhost:3000/api`.

## Premium materials and daily articles

Sign in to the Nexus admin page using `ADMIN_EMAIL` and `ADMIN_PASSWORD` to
publish paid PDF materials and free financial-track articles. Materials and
uploaded PDFs are stored under `backend/data/` by default; set `DATA_DIR` to
change that location. This data is intentionally excluded from Git.

PDF checkout uses a one-time M-Pesa Daraja STK Push in KES. For sandbox testing,
configure the Daraja sandbox credentials in `backend/.env` and set
`MPESA_CALLBACK_URL` to a publicly reachable HTTPS URL ending in
`/api/payments/mpesa/callback` (use a secure tunnel for local development).
Payments cannot be tested end-to-end until Daraja can reach that callback.
Set `MPESA_ENV=production` only when using live credentials.

## Build

```bash
npm run build:frontend
npm run build:backend
```
