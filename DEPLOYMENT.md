# Deployment Guide

This document details the deployment setup, environment configuration, and issues resolved for both the **Backend API** (`src/`, `prisma/`, `test/` at repository root) and the **Frontend Client** (`frontend/`).

- **Live Backend API (Render):** https://chamatracker-2.onrender.com/api/v1
- **Live Frontend Client (Vercel):** https://chama-tracker-vpit.vercel.app/
- **Repository:** https://github.com/Clarryson/ChamaTracker.git

---

## 1. Database Setup (Supabase PostgreSQL + Prisma 7)

Chama Tracker uses PostgreSQL hosted on Supabase, connected via Prisma 7 with `@prisma/adapter-pg` and `pg.Pool`.

### Connection Strings
1. **Runtime Pooled URL (`DATABASE_URL`)**
   - Uses the Supabase Supavisor Transaction Pooler on port `6543`:
     ```env
     DATABASE_URL=postgresql://postgres.<project-ref>:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require
     ```
2. **Migration Direct/Session URL (`DIRECT_URL`)**
   - Used by `prisma.config.ts` for Prisma CLI migrations (`prisma migrate deploy`) on port `5432`:
     ```env
     DIRECT_URL=postgresql://postgres.<project-ref>:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require
     ```

---

## 2. Backend API Deployment (`src/` — Render)

### Render Service Configuration
- **Root Directory:** `.` (repository root)
- **Build Command:**
  ```bash
  npm install && npm run prisma:generate && npm run build
  ```
- **Pre-Deploy / Migration Command:**
  ```bash
  npm run prisma:migrate:deploy
  ```
- **Start Command:**
  ```bash
  npm run start:prod
  ```
  *(Runs `node dist/main.js`, compiled from `src/main.ts`.)*

### Required Production Environment Variables
Configured in Render (`src/config/env.validation.ts` validates all variables at startup):

```env
NODE_ENV=production
PORT=3000
API_PREFIX=api/v1
LOG_LEVEL=log
LOG_FORMAT=json

DATABASE_URL=<supabase-transaction-pooler-6543-url>
DIRECT_URL=<supabase-session-pooler-5432-url>
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=false
DATABASE_POOL_MAX=10

JWT_ACCESS_SECRET=<strong-random-secret-min-32-chars>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<distinct-strong-random-secret-min-32-chars>
JWT_REFRESH_EXPIRES_IN=7d

SUPABASE_ENABLED=false
```

### Health Check Verification
- **Liveness:** `GET https://chamatracker-2.onrender.com/api/v1/health`
- **Database Readiness:** `GET https://chamatracker-2.onrender.com/api/v1/health/db`

### Backend Issues Encountered & Resolved
1. **Supabase TLS Chain Rejection (`SELF_SIGNED_CERT_IN_CHAIN`)**
   - **Cause:** Connecting `pg.Pool` to Supabase's Supavisor pooler against Node's default CA bundle triggered `SELF_SIGNED_CERT_IN_CHAIN`, and `pg` query parameters like `sslmode=require` could override explicit pool SSL options.
   - **Resolution:** Added `stripPgSslQueryParams` in `src/prisma/prisma.service.ts` to clean `sslmode` / `uselibpqcompat` from the connection string and configured explicit `ssl` options supporting either a pinned CA certificate (`DATABASE_SSL_CA_PATH`) or `DATABASE_SSL_REJECT_UNAUTHORIZED=false`.
2. **IPv4-Only Network Compatibility for Prisma Migrations**
   - **Cause:** Direct `db.<ref>.supabase.co:5432` connections require IPv6 on some hosting networks, causing Prisma migration failures on IPv4-only environments.
   - **Resolution:** Configured `prisma.config.ts` to prefer `DIRECT_URL` pointed at the Supavisor Session Pooler (`aws-1-eu-west-1.pooler.supabase.com:5432`), which supports IPv4 while preserving transaction pooling on port `6543` for `DATABASE_URL`.
3. **Missing Generated Prisma Client During Fresh Builds**
   - **Cause:** `src/generated/prisma` is excluded from Git (`.gitignore`), so running `nest build` or tests on a fresh clone/container fails if `prisma generate` has not executed.
   - **Resolution:** Added `npm run prisma:generate` prior to build and test execution in deployment scripts.
4. **Strict Production Secret & Placeholder Validation**
   - **Cause:** Startup validation (`src/config/env.validation.ts`) rejects placeholder strings, secrets shorter than 32 characters, or identical `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in production.
   - **Resolution:** Generated distinct, 32+ character secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in Render environment settings.

---

## 3. Frontend Client Deployment (`frontend/` — Vercel)

### Vercel Project Configuration
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Install Command:** `npm install`
- **Build Command:** `npm run build` *(executes `tsc -b && vite build`)*
- **Output Directory:** `dist`

### Required Environment Variables
Configured in Vercel Project Settings:

```env
VITE_API_URL=https://chamatracker-2.onrender.com/api/v1
```

### Frontend Issues Encountered & Resolved
1. **Production API Routing vs. Local Vite Proxy**
   - **Cause:** Locally, `frontend/vite.config.ts` proxies `/api` requests to `http://localhost:3000`. In production on Vercel, relative `/api/v1` requests would target the Vercel domain instead of the Render API.
   - **Resolution:** Configured `VITE_API_URL=https://chamatracker-2.onrender.com/api/v1` in Vercel so `frontend/src/api/client.ts` targets the live Render backend directly.
2. **Removing Offline Demo Mode for Production Integrity**
   - **Cause:** Earlier UI builds included an offline demo preview mode with hardcoded sample data that masked real backend connectivity and auth state.
   - **Resolution:** Removed demo mode state, sample data fixtures, and demo banners across `AuthContext`, `AppLayout`, `LandingPage`, `LoginPage`, and workspace pages so all authenticated views interact strictly with the live API.
3. **SPA Route Refresh Handling on Static Hosting**
   - **Cause:** Navigating directly to or refreshing client-side React Router paths (e.g., `/login`, `/dashboard`, `/loans/:id`) on static hosts can return `404` unless fallback routing to `index.html` is active.
   - **Guidance:** Ensure Vercel rewrites non-asset requests (`/(.*)`) to `/index.html` (via `frontend/vercel.json` or Vercel rewrite settings) for the `dist/` bundle.
