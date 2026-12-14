# Team Contributions — Chama Tracker

This document records the team roster, responsibilities, and verified GitHub contributions for **Chama Tracker**.

---

## Team Roster

| # | Name | GitHub / Commit Identity | Role |
|---|---|---|---|
| 1 | **Clarryson Kedogo** | `Clarryson` | Team Lead |
| 2 | **Kelvin Munyua** | `stonerite` | Backend Lead |
| 3 | **Faith Jebet** | `Faith-jebet` / `Faith Jebet` | Frontend Lead |
| 4 | **Ketim** | — | Quality Assurance (Q/A) |

---

## Individual Contributions

### 1. Clarryson Kedogo — Team Lead
Coordinated project architecture, repository setup, task division, and core backend foundation:
- **Repository & NestJS Initialization (`8315020`):** Created the `Clarryson/ChamaTracker` repository and initialized the NestJS + TypeScript project with Vitest, Oxlint, and Prettier tooling.
- **Configuration & Validation (`087213a`):** Built `@nestjs/config` typed environment validation (`src/config/env.validation.ts`, `AppConfigService`) and `.env.example` with strict production safety checks.
- **Core Backend Primitives (`0851405`):** Established shared guards (`AuthGuard`, `RolesGuard`), decorators (`@Public`, `@Roles`, `@CurrentUser`), `CorrelationIdMiddleware`, global `HttpExceptionFilter`, and `HealthModule` (`/health`, `/health/db`).
- **Prisma 7 & Supabase Pooling (`0a4cbcc`):** Configured Prisma 7 with `@prisma/adapter-pg`, `pg` connection pooling, and Supabase SSL support (`src/prisma/`).
- **Initial Database Schema & RBAC (`1ff94e5`, `d7c58a3`):** Authored the core Prisma schema and SQL migrations for `User`, `Group`, `GroupMembership`, `Role`, `Permission`, `RolePermission`, `GroupMembershipRole`, and `UserPlatformRole`, plus `AuthorizationPolicyService` and the role-permission catalog (`src/modules/roles/`).
- **User Registration Endpoint (`04819fb`):** Implemented `POST /api/v1/auth/register` with `bcrypt` hashing, E.164 phone/password DTO validation, Swagger annotations, unit tests, and E2E tests.

---

### 2. Kelvin Munyua (`stonerite`) — Backend Lead
Completed the full domain REST API, financial business logic, database schema expansion, automated tests, and cloud deployment pipeline:
- **Database Schema & Migration Expansion (`d634d39`):** Expanded `prisma/schema.prisma` and authored migration `20261206194000_add_chama_domain_tables` adding `RefreshToken`, `PasswordResetToken`, `GroupSettings`, `GroupInvitation`, `Contribution`, `Loan`, `LoanRepayment`, `LoanRepaymentSchedule`, `Meeting`, `Attendance`, `Announcement`, `Notification`, `FinancialTransaction`, and `AuditLog`.
- **JWT Authentication & Security (`d634d39`):** Upgraded `AuthGuard` to verify Bearer JWTs globally and completed `POST /auth/login`, `POST /auth/refresh` (HTTP-only rotating cookie), `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, and `POST /auth/reset-password`, plus `GroupAccessService` for group-level authorization and system-role seeding.
- **Complete Domain Modules (`d634d39`):** Implemented all remaining REST modules and financial rules:
  - `users` (profile, password update, activity log, personal financial summary)
  - `groups` (group creation auto-assigning `CHAIRPERSON`, single-chama enforcement, settings)
  - `memberships` (invitations, accept/reject flow, role assignment, status management)
  - `contributions` (recording, corrections, summaries, arrears, double-entry ledger entries)
  - `loans` (applications, self-approval blocking, installment schedule generation, disbursement)
  - `repayments` (balance calculation, overpayment prevention, interest/principal allocation, statements)
  - `meetings` (scheduling, attendance rolls, minutes), `announcements`, `notifications`, `audit-logs`, and `reports` (group dashboard, 6-month breakdown, CSV/JSON exports).
- **Automated Testing:** Added unit tests for high-risk loan/repayment logic (`loans.service.spec.ts`, `repayments.service.spec.ts`) and end-to-end workflow tests (`test/financial-workflows.e2e-spec.ts`) covering auth, RBAC, separation of duties, overpayment blocking, and cross-group isolation.
- **Integration & Cloud Deployment (`ade3f9f`, `b8a362d`, `66fe0e9`, `a895c75`, `b55e1df`, `e06aa1d`):** Merged PRs #1 and #2, fixed Prisma client generation for Render, added Vercel SPA rewrites and cross-origin cookie settings, fixed frontend `tsconfig.app.json` for Vercel builds, and normalized `/api/v1` API URL handling.

---

### 3. Faith Jebet — Frontend Lead
Designed, built, and refined the entire React 19 + TypeScript + Tailwind CSS v4 frontend application (`frontend/`):
- **Full Frontend Application (`4a72065`):** Built the green-themed Chama Tracker web interface including routing (`App.tsx`), role-aware `RouteGuards`, responsive `AppLayout`, shared UI component library (`ui.tsx`), `AuthContext`, and `ToastContext`.
- **Centralized API Layer (`4a72065`):** Implemented `frontend/src/api/client.ts` (Bearer token injection, automatic refresh retry, structured error parsing) and all 11 typed endpoint clients (`auth`, `users`, `groups`, `members`, `contributions`, `loans`, `repayments`, `meetings`, `announcements`, `notifications`, `reports`) with `api.types.ts`.
- **All Role & Operational Pages (`4a72065`):** Built public pages (`LandingPage`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `InvitationPage`), role-aware `DashboardPage`, `GroupPage`, `MembersPage`, `MemberDetailPage`, `ContributionsPage`, `LoansPage`, `LoanDetailPage`, `RepaymentsPage`, `MeetingsPage`, `MeetingDetailPage`, `AnnouncementsPage`, `ReportsPage`, `NotificationsPage`, `ProfilePage`, and `SettingsPage`.
- **Frontend Utilities & Tests (`4a72065`):** Implemented decimal-safe money formatting, date formatting, role permission helpers, and unit tests (`frontend/src/utils/money.test.ts`, `permissions.test.ts`).
- **UI Polish & Live API Transition (`8cd83ff`, PR #3 `a679fa3`):** Removed mock demo data (`demoData.ts`), improved visual layout and responsiveness across all 22+ pages, and drafted the initial `CONTRIBUTIONS.md` (`565a2b3`).

---

### 4. Ketim — Quality Assurance (Q/A)
Led functional testing, validation, and release quality verification:
- **Workflow & Role Testing:** Tested end-to-end user journeys across all four chama roles (Chairperson, Treasurer, Secretary, Member), verifying permissions, form validation, and error feedback.
- **Deployment & Integration Verification:** Validated live frontend-to-backend communication between Vercel (`https://chama-tracker-vpit.vercel.app/`) and Render (`https://chamatracker-2.onrender.com/api/v1`), surfacing signup/routing integration issues for rapid resolution.
- **UI/UX & Regression Review:** Reviewed page layouts, empty/loading states, and responsiveness across desktop and mobile viewports before final submission.

---

## Collaboration Workflow

- Feature development was organized across dedicated branches (`backend`, `frontend`, `stonerite_backend`).
- Major deliverables were integrated via GitHub Pull Requests:
  - **PR #1** (`ade3f9f`): Merged `frontend` into `backend`.
  - **PR #2** (`b8a362d`): Merged `stonerite_backend` (complete NestJS API & Prisma schema) into `backend`.
  - **PR #3** (`a679fa3`): Merged `frontend` UI improvements and live-API cleanup into `backend`.
- Frontend and backend teams coordinated on a shared API contract (`frontend/src/types/api.types.ts` ↔ NestJS DTOs & Swagger) so both deployments worked together cleanly.
