# Contributions

This document outlines the team roles and contributions for **Chama Tracker**.

## Team Contributors

### Clarryson Kedogo — Team Lead & Repository Creator
- Created and initialized the project repository.
- Served as Team Lead, coordinating project direction, task division, and team collaboration.

### Faith Jebet — Frontend
Built and maintained the React + TypeScript + Tailwind CSS frontend application (`frontend/`), including:
- **Application Shell, Routing & Context:**
  - App router setup (`frontend/src/App.tsx`) and role-aware route guards (`frontend/src/components/RouteGuards.tsx`).
  - Responsive navigation layout (`frontend/src/components/AppLayout.tsx`), shared UI components (`frontend/src/components/ui.tsx`), and global styling (`frontend/src/index.css`).
  - Session and notification state management (`frontend/src/context/AuthContext.tsx`, `frontend/src/context/ToastContext.tsx`).
- **API Client & Type Definitions:**
  - HTTP client with token refresh and error handling (`frontend/src/api/client.ts`).
  - Endpoint integrations for auth, users, groups, members, contributions, loans, repayments, meetings, announcements, reports, and notifications (`frontend/src/api/endpoints/`).
  - Shared frontend API types (`frontend/src/types/api.types.ts`).
- **Public & Authentication Pages:**
  - Landing page (`LandingPage.tsx`), sign-in (`LoginPage.tsx`), registration (`RegisterPage.tsx`), password recovery (`ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`), and group invitation handling (`InvitationPage.tsx`).
- **Workspace & Operational Pages:**
  - Role-tailored dashboards (`DashboardPage.tsx`) and chama group setup & policies (`GroupPage.tsx`).
  - Member directory, invitations, roles, and member detail views (`MembersPage.tsx`, `MemberDetailPage.tsx`).
  - Contributions and arrears tracking (`ContributionsPage.tsx`).
  - Loan applications, approvals, disbursements, schedules, statements, and repayments (`LoansPage.tsx`, `LoanDetailPage.tsx`, `RepaymentsPage.tsx`).
  - Meetings, attendance rolls, minutes, and group announcements (`MeetingsPage.tsx`, `MeetingDetailPage.tsx`, `AnnouncementsPage.tsx`).
  - Financial reports and CSV/JSON exports (`ReportsPage.tsx`).
- **Account Pages & Utilities:**
  - Notifications (`NotificationsPage.tsx`), user profile and activity log (`ProfilePage.tsx`), and account settings (`SettingsPage.tsx`).
  - Decimal-safe money formatting, date formatting, role permission helpers, and unit tests (`frontend/src/utils/`).

### Kelvin Munyua — Backend
Built and maintained the NestJS REST API backend (`src/`, `prisma/`, `test/`), including:
- **Core Architecture & Configuration:** NestJS project setup, typed environment validation (`src/config/`), global exception filter, correlation ID middleware, and role/permission guards (`src/common/`).
- **Database & Schema:** Prisma 7 configuration with `@prisma/adapter-pg` and Supabase SSL pooling (`src/prisma/`), plus PostgreSQL schema and migrations for Users, Groups, Memberships, Roles, and Permissions (`prisma/schema.prisma`).
- **Modules & Endpoints:** Health checks (`src/health/`), group-scoped role-permission catalog and `AuthorizationPolicyService` (`src/modules/roles/`), user registration endpoint with `bcrypt` hashing and Swagger/OpenAPI docs (`src/modules/auth/`).
- **Automated Testing:** Unit test suites (`src/**/*.spec.ts`) and end-to-end integration tests (`test/*.e2e-spec.ts`).

### Ketim — Quality Assurance (Q/A)
- Performed quality assurance testing, validation, and verification across application workflows and features.
