# Deployment Guide — Chama Tracker

This document describes how **Chama Tracker** is deployed in production across **Supabase** (PostgreSQL), **Render** (NestJS Backend), and **Vercel** (React Frontend), along with the real production deployment issues we encountered and how each was resolved.

---

## Production Architecture

```text
  [ User Browser ]
         │
         ▼
  Vercel (Static Site — React 19 + Vite)
  https://chama-tracker-vpit.vercel.app/
         │  HTTPS REST JSON + Credentials (HTTP-only Refresh Cookie)
         ▼
  Render (Node 24 Web Service — NestJS 12 API)
  https://chamatracker-2.onrender.com/api/v1
         │  SSL Pooled PostgreSQL (IPv4 Supavisor)
         ▼
  Supabase PostgreSQL (Prisma 7 + @prisma/adapter-pg)
  aws-1-eu-west-1.pooler.supabase.com (6543 runtime / 5432 migrations)
```

---

## 1. Database Setup (Supabase PostgreSQL)

1. Create a PostgreSQL project in **Supabase**.
2. Open **Connect → ORMs / Prisma** and copy the two **Supavisor Pooler** connection strings (IPv4 compatible):
   - **Transaction Pooler (`DATABASE_URL`, port `6543`)** for runtime API queries:
     ```text
     postgresql://postgres.<project-ref>:<PASSWORD>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require
     ```
   - **Session Pooler (`DIRECT_URL`, port `5432`)** for Prisma CLI migrations (`prisma migrate deploy`):
     ```text
     postgresql://postgres.<project-ref>:<PASSWORD>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require
     ```

---

## 2. Backend Deployment (Render Web Service)

- **Repository:** `Clarryson/ChamaTracker`
- **Branch:** `backend`
- **Root Directory:** *(project root)*
- **Runtime:** Node (`24.x`)
- **Build Command:**
  ```bash
  npm install --include=dev && npm run build
  ```
- **Start Command:**
  ```bash
  npm run prisma:migrate:deploy && npm run start:prod
  ```

### Required Production Environment Variables
Validated strictly at startup by `src/config/env.validation.ts`:

| Variable | Value / Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `API_PREFIX` | `api/v1` |
| `DATABASE_URL` | Supabase Transaction Pooler URL (port `6543`, `?pgbouncer=true&sslmode=require`) |
| `DIRECT_URL` | Supabase Session Pooler URL (port `5432`, `?sslmode=require`) |
| `DATABASE_SSL` | `true` |
| `DATABASE_SSL_REJECT_UNAUTHORIZED` | `false` *(for Supabase Supavisor CA chain unless `DATABASE_SSL_CA_PATH` is pinned)* |
| `JWT_ACCESS_SECRET` | Random secret, minimum 32 characters (no placeholder text) |
| `JWT_REFRESH_SECRET` | Distinct random secret, minimum 32 characters |
| `JWT_ACCESS_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | `7d` |

### Verification Endpoints
- Liveness check: `GET https://chamatracker-2.onrender.com/api/v1/health`
- Database check: `GET https://chamatracker-2.onrender.com/api/v1/health/db` (confirms `status: "connected"` and latency to Supabase)

---

## 3. Frontend Deployment (Vercel)

- **Repository:** `Clarryson/ChamaTracker`
- **Branch:** `backend`
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build` (`tsc -b && vite build`)
- **Output Directory:** `dist`
- **SPA Routing:** Configured via `frontend/vercel.json` to rewrite all routes (`/(.*)`) to `/index.html` so React Router deep links never 404 on reload.

### Environment Variables
| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://chamatracker-2.onrender.com/api/v1` |

---

## 4. Deployment Challenges Encountered & How We Solved Them

| # | Challenge | Root Cause | Resolution | Commit |
|---|---|---|---|---|
| 1 | `Cannot find module '../../generated/prisma/client.js'` during Render build | Prisma 7 generates its client into `src/generated/prisma`, which is gitignored. Render ran `nest build` before generating the client. | Added `"postinstall": "prisma generate"` and updated `"build": "prisma generate && nest build"` in `package.json`. | `66fe0e9` |
| 2 | `sh: 1: nest: not found` on Render | Setting `NODE_ENV=production` caused `npm install` to omit `devDependencies` (`@nestjs/cli`, `typescript`). | Updated Render Build Command to `npm install --include=dev && npm run build`. | Render config |
| 3 | `P1001: Can't reach database server at db.<ref>.supabase.co:5432` | Supabase's direct DB host is IPv6-only, while Render's outbound network is IPv4-only. | Switched `DATABASE_URL` and `DIRECT_URL` to Supabase's IPv4 Supavisor pooler (`aws-1-eu-west-1.pooler.supabase.com:6543` and `:5432`). All 5 migrations then applied cleanly. | Render env |
| 4 | Cross-origin refresh cookies & React Router 404s on Vercel | Vercel (`*.vercel.app`) and Render (`*.onrender.com`) are different sites, requiring `SameSite=None; Secure` cookies, and static hosts return 404 on SPA sub-routes without rewrites. | Added `frontend/vercel.json` SPA rewrites and updated production cookie flags in `src/modules/auth/auth.controller.ts` to `sameSite: 'none', secure: true`. | `a895c75` |
| 5 | Vercel build failed with `TS2307: Cannot find module 'node:test'` | `frontend/tsconfig.app.json` included Node.js test runner files (`*.test.ts`) during the browser `tsc -b` build. | Added `"exclude": ["src/**/*.test.ts", "src/**/*.test.tsx"]` to `frontend/tsconfig.app.json`. | `b55e1df` |
| 6 | Frontend signup failed with `Cannot POST /auth/register` | `VITE_API_URL` in Vercel was initially set to `https://chamatracker-2.onrender.com/` without the `/api/v1` global prefix. | Made `frontend/src/api/client.ts` automatically normalize `API_BASE_URL` and append `/api/v1` whenever `VITE_API_URL` omits it. | `e06aa1d` |

---

## 5. Post-Deployment Verification Checklist

- [x] `GET https://chamatracker-2.onrender.com/api/v1/health` returns `200 OK`
- [x] `GET https://chamatracker-2.onrender.com/api/v1/health/db` returns `status: "connected"`
- [x] `OPTIONS https://chamatracker-2.onrender.com/api/v1/auth/register` returns `204 No Content` with `Access-Control-Allow-Origin: https://chama-tracker-vpit.vercel.app` and `Access-Control-Allow-Credentials: true`
- [x] All 5 Prisma SQL migrations applied to Supabase PostgreSQL
- [x] Frontend deployed on Vercel (`https://chama-tracker-vpit.vercel.app/`) with SPA rewrites and `/api/v1` routing verified
