# Chama Tracker

**Chama Tracker** is a full-stack digital financial management platform built for Kenyan savings groups (*chamas*). It replaces manual notebooks, spreadsheets, and WhatsApp tracking with a transparent, role-based system for managing group memberships, contributions, loans, repayments, meetings, announcements, notifications, and financial reports.

---

## Live Deployed Application

| Service | Platform | Live URL |
|---|---|---|
| **Frontend Web App** | Vercel | https://chama-tracker-vpit.vercel.app/ |
| **Backend REST API** | Render | https://chamatracker-2.onrender.com/api/v1 |
| **API Health Check** | Render | https://chamatracker-2.onrender.com/api/v1/health |
| **Database Connectivity Check** | Render + Supabase | https://chamatracker-2.onrender.com/api/v1/health/db |

> **Note:** The backend runs on Render's free tier and may take ~30 seconds to wake up on the first request after inactivity.

---

## Core Features

### 1. Authentication & Account Security
- Email/password registration and login with **bcrypt** password hashing (`12` salt rounds).
- **JWT access tokens** (`Bearer`) paired with **HTTP-only rotating refresh token cookies** stored as SHA-256 hashes in PostgreSQL.
- Password change, forgot-password, and single-use password reset token flow.
- Global `AuthGuard` and `RolesGuard` with strict input validation (`class-validator` whitelist & `forbidNonWhitelisted`).

### 2. Role-Based Access Control & Separation of Duties
Every user belongs to one active chama in v1, with permissions enforced strictly at the group boundary by the backend:

| Capability | Chairperson | Treasurer | Secretary | Member |
|---|:---:|:---:|:---:|:---:|
| View group details & settings | Yes | Yes | Yes | Yes |
| Update group details & policies | Yes | No | No | No |
| Invite, assign roles, & manage members | Yes | No | No | No |
| Record & correct contributions | Yes | Yes | No | No |
| View all group contributions & arrears | Yes | Yes | No | Personal only |
| Apply for loans | Yes* | Yes* | Yes* | Yes |
| Approve / reject loan applications | Yes* | No | No | No |
| Disburse approved loans & record repayments | Yes | Yes | No | No |
| Schedule meetings, attendance & minutes | Yes | No | Yes | View only |
| Publish group announcements | Yes | No | Yes | View only |
| Group dashboards & CSV/JSON financial reports | Yes | Yes | Dashboard | Personal summary |

*\*Separation of duties: Officials may apply for loans as members, but **no official can approve their own loan application** (enforced on the backend with `403 Forbidden`).*

### 3. Financial Workflows & Ledger Integrity
- **Contributions:** Record payments by method (`CASH`, `MPESA`, `BANK_TRANSFER`, `CHEQUE`, `OTHER`), track monthly/weekly arrears per member, and audit corrections without silent deletion.
- **Loans:** Full lifecycle (`PENDING` → `APPROVED` → `ACTIVE` → `COMPLETED` / `REJECTED` / `DEFAULTED` / `CANCELLED`), automatic installment schedule generation, and separation between approval and disbursement.
- **Loan Repayments:** Authoritative backend balance calculation, interest-then-principal allocation, overpayment prevention, automatic installment updates, and automatic transition to `COMPLETED` once settled.
- **Double-Entry Ledger & Audit Trail:** Every contribution, loan disbursement, and repayment posts a `FinancialTransaction` record and an `AuditLog` entry.
- **Decimal Precision:** All monetary values use PostgreSQL `DECIMAL(14,2)` and are serialized as 2-decimal strings (e.g. `"5000.00"`).

### 4. Governance, Communication & Reporting
- **Meetings:** Schedule meetings, record `PRESENT`/`ABSENT`/`EXCUSED` attendance rolls, and save meeting minutes.
- **Announcements & Notifications:** Pinned group announcements and automatic in-app notifications for contributions, loan decisions, repayments, meetings, and announcements.
- **Dashboards & Reports:** Role-aware group dashboard, 6-month financial breakdown, contribution/loan/repayment/member reports, and **CSV / JSON export**.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons |
| **Backend** | NestJS 12, TypeScript, Express, `class-validator`, `class-transformer`, Swagger/OpenAPI |
| **Database & ORM** | PostgreSQL (Supabase), Prisma 7 (`@prisma/adapter-pg`, `pg`) |
| **Auth & Security** | `@nestjs/jwt`, `bcrypt`, `cookie-parser`, CORS with credentials, global exception filter |
| **Testing & Quality** | Vitest, Supertest, Node test runner (frontend utilities), Oxlint (`--type-aware`), Prettier |
| **Deployment** | Render (Backend Web Service), Vercel (Frontend Static Site), Supabase (Managed PostgreSQL) |

---

## Architecture & Repository Structure

```text
ChamaTracker/
├── prisma/
│   ├── schema.prisma                  # 22 PostgreSQL models (Users, Groups, Loans, Ledger, Audit, etc.)
│   └── migrations/                    # 5 versioned SQL migrations
├── src/                               # NestJS REST API (/api/v1)
│   ├── main.ts                        # Bootstrap entrypoint
│   ├── app.module.ts                  # Root module + global AuthGuard, RolesGuard, HttpExceptionFilter
│   ├── app.setup.ts                   # CORS, cookie-parser, ValidationPipe, Swagger (/api/v1/docs)
│   ├── config/                        # Strict typed env validation (AppConfigService)
│   ├── common/                        # Decorators, guards, exception filter, money & pagination utils
│   ├── prisma/                        # Prisma 7 service with pg pool + SSL config
│   ├── health/                        # /health and /health/db endpoints
│   └── modules/
│       ├── auth/                      # Register, login, refresh, logout, me, forgot/reset password
│       ├── users/                     # Profile, password change, activity, personal financial summary
│       ├── groups/                    # Group CRUD and group policy settings
│       ├── memberships/               # Member directory, roles, status, and token invitations
│       ├── roles/                     # Role-permission catalog, AuthorizationPolicyService, GroupAccessService
│       ├── contributions/             # Recording, corrections, summaries, and arrears
│       ├── loans/                     # Applications, approvals, rejections, disbursements, schedules
│       ├── repayments/                # Repayment recording, balance, and full statements
│       ├── meetings/                  # Meetings, attendance rolls, and minutes
│       ├── announcements/             # Group announcements
│       ├── notifications/             # User notifications and unread counts
│       ├── audit-logs/                # Centralized audit logging
│       └── reports/                   # Group dashboard, financial summaries, and CSV/JSON exports
├── test/                              # End-to-end (E2E) integration test suites
│   ├── app.e2e-spec.ts
│   ├── auth.e2e-spec.ts
│   └── financial-workflows.e2e-spec.ts
├── frontend/                          # React + Vite + Tailwind CSS application
│   ├── vercel.json                    # SPA rewrite rules for Vercel
│   └── src/
│       ├── api/                       # Centralized HTTP client + 11 typed endpoint modules
│       ├── components/                # AppLayout, RouteGuards, reusable UI components
│       ├── context/                   # AuthContext and ToastContext
│       ├── pages/                     # Public, Dashboard, Group, Members, Contributions, Loans, Repayments, Meetings, Announcements, Reports, Account
│       ├── types/                     # Shared API contract TypeScript definitions
│       └── utils/                     # Money formatting, date formatting, permissions + unit tests
├── DEPLOYMENT.md                      # Production deployment guide & challenges resolved
└── CONTRIBUTIONS.md                   # Team roles and commit-backed contributions
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 22` (tested on Node 24)
- **npm** `>= 10`
- A **PostgreSQL** database (local or Supabase)

### 1. Clone the Repository
```bash
git clone https://github.com/Clarryson/ChamaTracker.git
cd ChamaTracker
```

### 2. Configure Backend Environment
Copy `.env.example` to `.env` and fill in your PostgreSQL and JWT settings:
```bash
cp .env.example .env
```
Key variables in `.env`:
```env
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1
DATABASE_URL=postgresql://postgres.<ref>:<PASSWORD>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require
DIRECT_URL=postgresql://postgres.<ref>:<PASSWORD>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=false
JWT_ACCESS_SECRET=your-32-char-or-longer-access-secret-key
JWT_REFRESH_SECRET=your-32-char-or-longer-different-refresh-secret
```

### 3. Install Backend Dependencies, Migrate & Run
```bash
npm install
npm run prisma:migrate:deploy
npm run start:dev
```
- Backend API: `http://localhost:3000/api/v1`
- Swagger UI (non-production): `http://localhost:3000/api/v1/docs`

### 4. Install & Run Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
- Frontend App: `http://localhost:5173` (Vite proxies `/api` requests to `http://localhost:3000` automatically).

---

## Testing & Verification

### Backend Tests (Vitest + Supertest)
```bash
# Run all unit tests (13 test files, 35 tests)
npm test

# Run all E2E integration tests (3 test files, 14 tests)
npm run test:e2e

# Run test coverage report
npm run test:cov

# TypeScript typechecking & type-aware linting
npm run typecheck
npm run lint
```

**What is tested:**
- **Auth & Security (`auth.service.spec.ts`, `auth.e2e-spec.ts`, `guards.spec.ts`):** `bcrypt` password hashing, duplicate email/phone `409` handling, strict DTO validation, JWT `AuthGuard` `401` enforcement, and `RolesGuard` checks.
- **Role & Group Isolation (`roles-permissions.spec.ts`, `financial-workflows.e2e-spec.ts`):** Strict group-scoped membership enforcement, cross-group `403` isolation, and blocking ordinary members from treasury endpoints.
- **High-Risk Financial Logic (`loans.service.spec.ts`, `repayments.service.spec.ts`, `financial-workflows.e2e-spec.ts`):** Decimal loan interest & installment schedule calculations, blocking Chairpersons from approving their own loans (`403`), rejecting disbursement of unapproved loans (`400`), blocking repayments on completed loans (`400`), and preventing overpayments exceeding outstanding balances (`400`).
- **Database Schema & Config (`schema-relations.spec.ts`, `prisma.service.spec.ts`, `env.validation.spec.ts`):** Prisma 7 model relations, SQL migration constraints, and production environment validation.

### Frontend Tests & Build
```bash
cd frontend
npm test        # Unit tests for decimal money & role permission utilities
npm run build   # TypeScript check + Vite production bundle
```

---

## Application Walkthrough (UI Overview)

The deployed frontend at https://chama-tracker-vpit.vercel.app/ provides dedicated interfaces for every role:
- **Public & Onboarding:** Landing page, account registration, login, forgot/reset password, and invitation acceptance (`/invitations/:token`).
- **Role-Aware Dashboards:** Real-time totals for contributions, arrears, loans disbursed, repayments, cash balance, upcoming meetings, and announcements.
- **Treasury & Loans:** Contribution recording & arrears table, loan application & approval queue, disbursement actions, repayment recording, and detailed loan statements & installment schedules.
- **Governance & Reports:** Meeting scheduler, attendance roll & minutes editor, pinned announcements, notifications center, and exportable CSV/JSON financial reports.

---

## Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) — Production deployment architecture, Render/Vercel/Supabase setup, and real deployment challenges resolved.
- [CONTRIBUTIONS.md](./CONTRIBUTIONS.md) — Team roster, roles, and commit-backed contributions for each team member.

---

## Team

| Name | Role |
|---|---|
| **Clarryson Kedogo** | Team Lead |
| **Kelvin Munyua** (`stonerite`) | Backend Lead |
| **Faith Jebet** | Frontend Lead |
| **Ketim** | Quality Assurance (Q/A) |
