# Chama Tracker

A digital savings, loan, and group governance management platform built for Kenyan chamas and community savings groups.

## Live Deployments & Repository

- **Frontend (Vercel):** https://chama-tracker-vpit.vercel.app/
- **Backend API (Render):** https://chamatracker-2.onrender.com/api/v1
- **GitHub Repository:** https://github.com/Clarryson/ChamaTracker.git

---

## Features

- **Role-Based Access Control & Separation of Duties**
  - Supports four group roles: **Chairperson**, **Treasurer**, **Secretary**, and **Member**, enforced via group-scoped authorization policies (`AuthorizationPolicyService`) and frontend route/action guards.
- **Authentication & Account Management**
  - User registration with `bcrypt` password hashing, email normalization, and E.164 phone number validation.
  - JWT access/refresh session handling, password reset/change flows, personal activity log, and in-app notifications.
- **Group Setup & Member Governance**
  - Create and configure chama profiles, contribution amounts/frequencies (`MONTHLY` / `WEEKLY`), interest rates, loan multipliers, and late penalties.
  - Tokenized member invitations, role assignment, membership status updates (`ACTIVE` / `SUSPENDED`), and member detail views.
- **Contributions & Arrears Tracking**
  - Record member contributions (`MPESA`, `CASH`, `BANK_TRANSFER`, `CHEQUE`, `OTHER`), track arrears across missed periods, and apply audited contribution corrections.
- **Loan Lifecycle & Repayments**
  - Members apply for loans; Chairpersons approve or reject applications (excluding self-loans); officials record disbursements; Treasurers log repayments with automatic schedule and statement views.
- **Meetings, Minutes & Announcements**
  - Schedule meetings, record `PRESENT` / `ABSENT` / `EXCUSED` attendance rolls, save official minutes, and publish pinned/group announcements.
- **Financial Reports & Exports**
  - Group treasury summaries, monthly cashflow breakdowns, portfolio views, and CSV/JSON exports.
- **API Reliability & Health Probes**
  - Request correlation headers (`X-Request-Id`), standardized exception responses (`HttpExceptionFilter`), `/api/v1/health` and `/api/v1/health/db` endpoints, and Swagger/OpenAPI docs in non-production (`/api/v1/docs`).

---

## Tech Stack

### Backend API (`src/`, `prisma/`, `test/`)
- **Framework:** NestJS 12 (TypeScript 6)
- **Database & ORM:** PostgreSQL (Supabase) with Prisma 7 (`@prisma/adapter-pg` + `pg`)
- **Validation & Docs:** `class-validator`, `class-transformer`, `@nestjs/swagger`
- **Security:** `bcrypt`, typed environment validation (`@nestjs/config`), role & permission guards
- **Testing & Linting:** Vitest, Supertest, Oxlint, Prettier

### Frontend Client (`frontend/`)
- **Framework:** React 19 + TypeScript 5.8 + Vite 6
- **Styling & Icons:** Tailwind CSS v4, Lucide React
- **Routing:** React Router v7

---

## Repository Structure

```text
ChamaTracker/
├── src/                    # NestJS Backend API source (modules, common, config, health, prisma)
├── prisma/                 # Prisma schema & PostgreSQL migrations
├── test/                   # Backend E2E integration tests (*.e2e-spec.ts)
├── frontend/               # React + Vite frontend client
│   └── src/
│       ├── api/            # Fetch API client & endpoint wrappers
│       ├── components/     # AppLayout, RouteGuards, shared HCI UI components
│       ├── context/        # AuthContext & ToastContext
│       ├── pages/          # Public, dashboard, finance, governance & account pages
│       └── utils/          # Money decimal formatting, date helpers, permissions & tests
├── docs/screenshots/       # Application UI screenshots
├── DEPLOYMENT.md           # Deployment guide and resolved issues (API & Client)
└── CONTRIBUTIONS.md        # Individual team member contributions
```

---

## Local Setup Instructions

### Prerequisites
- Node.js 22+ (or 24) and npm
- PostgreSQL database (or a Supabase project)

### 1. Clone the Repository

```bash
git clone https://github.com/Clarryson/ChamaTracker.git
cd ChamaTracker
```

### 2. Backend API Setup (`src/`)

```bash
# Install dependencies
npm install

# Configure environment variables
cp .env.example .env
# Edit .env with your DATABASE_URL, DIRECT_URL, JWT_ACCESS_SECRET, and JWT_REFRESH_SECRET

# Generate Prisma 7 client
npm run prisma:generate

# Apply database migrations (requires valid DIRECT_URL / DATABASE_URL)
npm run prisma:migrate:deploy

# Start the API in watch mode (default: http://localhost:3000/api/v1)
npm run start:dev
```

Run backend verification checks:

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

### 3. Frontend Client Setup (`frontend/`)

```bash
cd frontend
npm install

# Optional: configure custom API URL (defaults to /api/v1 Vite proxy -> http://localhost:3000)
cp .env.example .env

# Start Vite dev server (http://localhost:5173)
npm run dev
```

Run frontend verification checks:

```bash
cd frontend
npm run typecheck
npm test
npm run build
```

---

## Screenshots

### Landing Page
![Chama Tracker Landing Page](docs/screenshots/landing-page.png)

### Sign In Page
![Chama Tracker Sign In Page](docs/screenshots/login-page.png)

### Create Account Page
![Chama Tracker Create Account Page](docs/screenshots/register-page.png)

---

## Additional Documentation

- [Deployment Guide (API & Client)](DEPLOYMENT.md)
- [Team Contributions](CONTRIBUTIONS.md)
