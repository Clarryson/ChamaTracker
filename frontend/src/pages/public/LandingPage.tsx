import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  FileBarChart2,
  HandCoins,
  Leaf,
  Lock,
  PiggyBank,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function LandingPage() {
  const { isAuthenticated, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  function handleLaunchDemo() {
    enterDemoMode('CHAIRPERSON');
    navigate('/dashboard');
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] text-[#0f2419]">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-emerald-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-emerald-950">
              Chama Tracker
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-emerald-700">
              Features
            </a>
            <a href="#roles" className="hover:text-emerald-700">
              Group Roles
            </a>
            <a href="#transparency" className="hover:text-emerald-700">
              Ledger Integrity
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-linear-to-br from-emerald-950 via-emerald-900 to-emerald-800 py-20 text-white sm:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-800/70 px-3.5 py-1 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Built for Kenyan Savings Groups &amp; Chamas
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Transparent Chama Finances Without Notebooks or Spreadsheets.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-100/90 sm:text-lg">
              Digitize member contributions, loan applications, approvals,
              repayments, meetings, and financial summaries in one green,
              audit-ready workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 text-sm font-bold text-emerald-950 shadow-lg transition hover:bg-emerald-300"
              >
                Create Chama Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-900/60 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                Explore Interactive Demo
              </button>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-xs font-medium text-emerald-200">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                KES Decimal Precision
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Role-Based Access Control
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Separation of Duties
              </span>
            </div>
          </div>

          {/* Preview Summary Card */}
          <div className="rounded-3xl border border-emerald-700/60 bg-white/95 p-6 text-emerald-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Unity Savings Group • Embu
                </p>
                <h2 className="mt-0.5 text-lg font-bold">
                  Live Chama Treasury Overview
                </h2>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                ACTIVE
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3.5">
              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="text-xs font-medium text-emerald-800">
                  Total Contributions
                </p>
                <p className="money mt-1 text-xl font-extrabold text-emerald-950">
                  KES 150,000.00
                </p>
              </div>
              <div className="rounded-2xl bg-teal-50 p-4">
                <p className="text-xs font-medium text-teal-800">
                  Cash Balance
                </p>
                <p className="money mt-1 text-xl font-extrabold text-teal-950">
                  KES 90,000.00
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600">
                  Loans Disbursed
                </p>
                <p className="money mt-1 text-lg font-bold text-slate-900">
                  KES 60,000.00
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-4">
                <p className="text-xs font-medium text-amber-800">
                  Outstanding Loans
                </p>
                <p className="money mt-1 text-lg font-bold text-amber-950">
                  KES 35,000.00
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5 text-xs text-emerald-900">
              <strong>Accountability rule:</strong> Every contribution, loan
              approval, disbursement, and repayment is server-validated and
              logged for all authorized members to inspect.
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-18 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Version 1 Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold text-emerald-950">
            Everything your chama needs to run smoothly
          </h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: <PiggyBank className="h-6 w-6" />,
              title: 'Contribution Tracking & Arrears',
              desc: 'Record monthly or weekly savings via Cash, M-Pesa reference, or Bank Transfer, and automatically identify contribution arrears.',
            },
            {
              icon: <HandCoins className="h-6 w-6" />,
              title: 'Loan Workflow & Schedules',
              desc: 'Members apply online, Chairpersons approve or reject (never their own loans), officials record disbursement, and Treasurers log repayments.',
            },
            {
              icon: <CalendarCheck className="h-6 w-6" />,
              title: 'Meetings, Attendance & Minutes',
              desc: 'Schedule chama meetings, mark Present/Absent/Excused attendance rolls, and archive official minutes.',
            },
            {
              icon: <Users className="h-6 w-6" />,
              title: 'Member & Role Governance',
              desc: 'Invite members via secure tokens, assign Chairperson, Treasurer, Secretary, or Member roles, and manage membership status.',
            },
            {
              icon: <FileBarChart2 className="h-6 w-6" />,
              title: 'Financial Reports & Export',
              desc: 'Authoritative group dashboards, contribution and loan portfolio summaries, and CSV/JSON data exports.',
            },
            {
              icon: <Lock className="h-6 w-6" />,
              title: 'JWT Security & Auditability',
              desc: 'Protected REST endpoints, group isolation, decimal-string monetary transport, and transparent member notifications.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                {item.icon}
              </div>
              <h3 className="mt-4 text-lg font-bold text-emerald-950">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="border-y border-emerald-100 bg-white py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Clear Separation of Duties
            </p>
            <h2 className="mt-2 text-3xl font-bold text-emerald-950">
              Tailored workspaces for all 4 chama roles
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                role: 'Chairperson',
                points: [
                  'Manage group & policy settings',
                  'Invite members & assign roles',
                  'Approve or reject loan requests',
                  'Full financial summaries & reports',
                ],
              },
              {
                role: 'Treasurer',
                points: [
                  'Record member contributions',
                  'Track contribution arrears',
                  'Record loan repayments',
                  'Monitor cash & loan balances',
                ],
              },
              {
                role: 'Secretary',
                points: [
                  'Schedule & update meetings',
                  'Record member attendance',
                  'Maintain meeting minutes',
                  'Publish group announcements',
                ],
              },
              {
                role: 'Member',
                points: [
                  'View personal savings & arrears',
                  'Apply for group loans',
                  'Track loan balance & schedule',
                  'Read announcements & meetings',
                ],
              },
            ].map((card) => (
              <div
                key={card.role}
                className="rounded-2xl border border-emerald-100 bg-[#f7fbf8] p-5"
              >
                <span className="inline-block rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                  {card.role}
                </span>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                  {card.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="transparency" className="bg-emerald-950 py-10 text-emerald-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Leaf className="h-4 w-4 text-emerald-400" />
            Chama Tracker • Digital Chama Management System
          </div>
          <p className="text-xs text-emerald-300/80">
            Powered by NestJS REST API, Prisma 7 &amp; PostgreSQL.
          </p>
        </div>
      </footer>
    </div>
  );
}
