# Connectly — GitHub + Vercel + Neon PostgreSQL

Connectly is an 18+ social discovery, friendship, and dating web application built as a **single unified project** with **no separate backend server**:

- **GitHub:** Source repository (`https://github.com/sandeep2060/Connectly.git`)
- **Vercel (Free Hobby Plan):** Serves the Vite + React SPA (`dist/`) and handles `/api/*` via **1 single Vercel Serverless Function** (`api/index.js`)
- **Neon (Free Plan):** Serverless PostgreSQL database via Neon's pooled connection string (`-pooler` + `?sslmode=require`), with automatic idempotent schema initialization on first request

```text
api/
  index.js               -> Single catch-all Vercel Serverless Function for /api/*
  _lib/                  -> Shared API handlers, Neon pg.Pool, auth, profile & inline photo storage
database/
  schema.sql             -> Full PostgreSQL schema reference
  migrate.js             -> Optional manual migration runner (npm run db:migrate)
  migrations/
    001_init_auth.sql
    002_onboarding_profiles.sql
src/                     -> React + Vite + Tailwind CSS frontend
tests/                   -> Automated API & serverless handler tests (npm run test:api)
vercel.json              -> Vite build + /api/* catch-all rewrite + SPA fallback
```

---

## Deploy with GitHub + Vercel + Neon (100% Free Tier)

### 1. Create a Free Neon PostgreSQL Database

1. Sign in to [Neon](https://neon.tech) and create a project on the **Free** plan.
2. Copy the **Pooled** connection string (`postgresql://USER:PASSWORD@YOUR-NEON-HOST-pooler.neon.tech/neondb?sslmode=require`).

### 2. Push to GitHub

Ensure `.env` is never committed (`.gitignore` excludes it):

```bash
git add .
git commit -m "chore: unify serverless Vercel + Neon deployment"
git push origin main
```

### 3. Deploy on Vercel (Free Hobby Plan)

1. Go to [Vercel Dashboard](https://vercel.com/new) and import your GitHub repository.
2. Leave the **Vite** settings as detected by `vercel.json` (`npm run build` -> `dist`).
3. Add these **Environment Variables** in **Project Settings → Environment Variables**:

| Variable | Value | Environments |
| --- | --- | --- |
| `DATABASE_URL` | Your Neon pooled connection string (`?sslmode=require`) | Production, Preview |
| `JWT_ACCESS_SECRET` | Random secret with 32+ characters (`openssl rand -hex 32`) | Production, Preview |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Production, Preview |
| `REFRESH_TOKEN_EXPIRES_IN` | `7d` | Production, Preview |
| `REQUIRE_EMAIL_VERIFICATION` | `false` | Production, Preview |

4. Deploy! Tables and seed catalogs (`interests`, `connection_intentions`) are created automatically in Neon on the first API request (or you can run `npm run db:migrate` manually).
5. Verify deployment:
   ```bash
   curl -i https://your-project.vercel.app/api/health
   ```

*(Profile photos are compressed in the browser and stored directly in Neon PostgreSQL by default—no extra paid storage service required.)*

---

## Local Development (Single Command, No Separate Server)

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (your Neon URL) and `JWT_ACCESS_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies and start the app:
   ```bash
   npm install
   npm run dev
   ```
   `npm run dev` serves both the React frontend and `/api/*` endpoints together on `http://localhost:5173`.

---

## Automated Tests & Production Build

```bash
npm run test:api
npm run build
```
