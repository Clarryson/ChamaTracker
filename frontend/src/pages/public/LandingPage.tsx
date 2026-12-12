import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  FileBarChart2,
  HandCoins,
  Leaf,
  PiggyBank,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#f5faf6] text-[#0f2419]">
      <header className="sticky top-0 z-30 border-b border-emerald-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <Leaf className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-emerald-950">
              Chama Tracker
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a href="#overview" className="hover:text-emerald-700">
              What It Covers
            </a>
            <a href="#roles" className="hover:text-emerald-700">
              Group Roles
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
                  Create Account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-emerald-100 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-5xl">
              Clear, Shared Financial Records for Your Chama
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Keep member contributions, loan requests, repayments, meeting
              minutes, and group reports in one organized place where every
              member sees what pertains to them.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
                >
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
                  >
                    Create Account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-6 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                  >
                    Sign In to Your Chama
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        <section
          id="overview"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-emerald-950 sm:text-3xl">
              Core Chama Tasks
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Focused tools built around how savings groups actually operate.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <PiggyBank className="h-5 w-5" aria-hidden="true" />,
                title: 'Contributions & Arrears',
                desc: 'Log deposits via Cash, M-Pesa, or Bank Transfer and see missed periods clearly.',
              },
              {
                icon: <HandCoins className="h-5 w-5" aria-hidden="true" />,
                title: 'Loans & Repayments',
                desc: 'Apply for loans, review terms, track repayment schedules, and record payments.',
              },
              {
                icon: <CalendarCheck className="h-5 w-5" aria-hidden="true" />,
                title: 'Meetings & Minutes',
                desc: 'Schedule meetings, mark member attendance, and preserve group resolutions.',
              },
              {
                icon: <FileBarChart2 className="h-5 w-5" aria-hidden="true" />,
                title: 'Statements & Reports',
                desc: 'Review group cash balances, member totals, and export CSV or JSON records.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  {item.icon}
                </div>
                <h3 className="mt-4 text-base font-bold text-emerald-950">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="roles"
          className="border-t border-emerald-100 bg-white py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-emerald-950 sm:text-3xl">
                Responsibilities by Role
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Each member sees actions tailored to their role in the group.
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  role: 'Chairperson',
                  points: [
                    'Set up group & loan policies',
                    'Invite members & assign roles',
                    'Approve or reject loan requests',
                    'Review full financial reports',
                  ],
                },
                {
                  role: 'Treasurer',
                  points: [
                    'Record member contributions',
                    'Monitor contribution arrears',
                    'Record loan repayments',
                    'Track cash & loan balances',
                  ],
                },
                {
                  role: 'Secretary',
                  points: [
                    'Schedule & update meetings',
                    'Mark member attendance',
                    'Save official meeting minutes',
                    'Publish group announcements',
                  ],
                },
                {
                  role: 'Member',
                  points: [
                    'Check personal savings & arrears',
                    'Submit loan applications',
                    'View loan balance & schedule',
                    'Read meetings & announcements',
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
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-emerald-900 bg-emerald-950 py-8 text-emerald-200">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Leaf className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Chama Tracker
          </div>
          <p className="text-emerald-300/80">
            Digital savings and loan record management for chamas.
          </p>
        </div>
      </footer>
    </div>
  );
}
