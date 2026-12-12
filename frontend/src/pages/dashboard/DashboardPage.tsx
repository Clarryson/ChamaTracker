import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  HandCoins,
  Megaphone,
  PiggyBank,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { ApiError, reportsApi, usersApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
  loanStatusTone,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import type {
  GroupDashboardData,
  MemberFinancialSummary,
} from '@/types/api.types';
import { formatDate, formatDateTime } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import { isOfficial, ROLE_LABELS } from '@/utils/permissions';

export function DashboardPage() {
  const { user, group } = useAuth();
  const navigate = useNavigate();

  const role = user?.role ?? null;
  const groupId = user?.groupId || group?.id || null;
  const currency = group?.currency || 'KES';

  const [groupDash, setGroupDash] = useState<GroupDashboardData | null>(null);
  const [memberDash, setMemberDash] = useState<MemberFinancialSummary | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteTokenInput, setInviteTokenInput] = useState('');

  async function loadDashboard() {
    if (!groupId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (isOfficial(role)) {
        const data = await reportsApi.getDashboard(groupId);
        setGroupDash(data);
      } else {
        const data = await usersApi.getMyFinancialSummary();
        setMemberDash(data);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load dashboard summary.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, role]);

  if (!groupId) {
    return (
      <div>
        <PageHeader
          title="Welcome to Chama Tracker"
          subtitle="You do not belong to a chama yet. Create a new savings group or open an invitation."
        />
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="p-6">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"
            >
              <Building2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-emerald-950">
              Start a New Chama
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Set up your group profile and contribution schedule. As the
              creator, you will be assigned the Chairperson role.
            </p>
            <Link
              to="/group"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Chama Group
            </Link>
          </Card>

          <Card className="p-6">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700"
            >
              <Users className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-emerald-950">
              Accept an Invitation
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Paste the invitation token shared by your chama Chairperson to
              review and accept your membership.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inviteTokenInput.trim()) {
                  navigate(`/invitations/${inviteTokenInput.trim()}`);
                }
              }}
              className="mt-4 flex gap-2"
            >
              <label htmlFor="invite-token-input" className="sr-only">
                Invitation token
              </label>
              <input
                id="invite-token-input"
                type="text"
                value={inviteTokenInput}
                onChange={(e) => setInviteTokenInput(e.target.value)}
                placeholder="Paste invitation token..."
                className="flex-1 rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="submit"
                disabled={!inviteTokenInput.trim()}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                Open
              </button>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  if (loading) {
    return <LoadingState message="Loading your chama dashboard..." />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Dashboard" />
        <ErrorBanner message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  // MEMBER DASHBOARD
  if (role === 'MEMBER' && memberDash) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Dashboard"
          subtitle={`Personal savings and loan standing in ${group?.name ?? 'your chama'}`}
          actions={
            <>
              <Link
                to="/loans"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <HandCoins className="h-4 w-4" aria-hidden="true" />
                Apply for Loan
              </Link>
              <Link
                to="/contributions"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                My Contributions
              </Link>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Contributed"
            value={formatMoney(memberDash.contributions.totalContributed, currency)}
            hint={`Expected: ${formatMoney(memberDash.contributions.expectedContributions, currency)}`}
            icon={<PiggyBank className="h-5 w-5" />}
          />
          <StatCard
            label="Contribution Arrears"
            value={formatMoney(memberDash.contributions.arrears, currency)}
            hint={
              memberDash.contributions.arrears === '0.00'
                ? 'Up to date'
                : 'Balance owed to group'
            }
            icon={<AlertCircle className="h-5 w-5" />}
            accent={
              memberDash.contributions.arrears !== '0.00' ? 'amber' : 'emerald'
            }
          />
          <StatCard
            label="Total Borrowed"
            value={formatMoney(memberDash.loans.totalBorrowed, currency)}
            hint={`${memberDash.loans.activeLoans} active loan(s)`}
            icon={<HandCoins className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Outstanding Loan Balance"
            value={formatMoney(memberDash.loans.outstandingBalance, currency)}
            hint={`Repaid: ${formatMoney(memberDash.loans.totalRepaid, currency)}`}
            icon={<Wallet className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Upcoming Meetings
              </h2>
              <Link
                to="/meetings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                View all <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {memberDash.upcomingMeetings.length === 0 ? (
              <EmptyState
                title="No upcoming meetings"
                description="Scheduled group meetings will appear here."
              />
            ) : (
              <div className="space-y-3">
                {memberDash.upcomingMeetings.map((mtg) => (
                  <Link
                    key={mtg.id}
                    to={`/meetings/${mtg.id}`}
                    className="block rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 transition hover:bg-emerald-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-emerald-950">
                        {mtg.title}
                      </p>
                      <StatusBadge label={mtg.status} tone="green" />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {formatDateTime(mtg.meetingDate)} • {mtg.location || 'Venue TBA'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Recent Activities
              </h2>
              <Link
                to="/profile"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                Full log <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {memberDash.recentActivities.length === 0 ? (
              <EmptyState
                title="No recent activities"
                description="Your recorded contributions, repayments, and loan updates appear here."
              />
            ) : (
              <div className="divide-y divide-emerald-100">
                {memberDash.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-emerald-950">
                        {act.action}
                      </p>
                      <p className="text-xs text-slate-600">{act.description}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateTime(act.createdAt)}
                      </p>
                    </div>
                    {act.amount ? (
                      <span className="money text-sm font-bold text-emerald-700">
                        {formatMoney(act.amount, currency)}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // SECRETARY DASHBOARD
  if (role === 'SECRETARY' && groupDash) {
    const meetings = groupDash.upcomingMeetings ?? [];
    const announcements = groupDash.recentAnnouncements ?? [];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Secretary Dashboard"
          subtitle={`Meetings, attendance, and announcements for ${groupDash.group.name}`}
          actions={
            <>
              <Link
                to="/meetings"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Schedule Meeting
              </Link>
              <Link
                to="/announcements"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                <Megaphone className="h-4 w-4" aria-hidden="true" />
                New Announcement
              </Link>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Members"
            value={String(groupDash.group.totalMembers)}
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            label="Upcoming Meetings"
            value={String(meetings.length)}
            icon={<CalendarDays className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Recent Announcements"
            value={String(announcements.length)}
            icon={<Megaphone className="h-5 w-5" />}
          />
          <StatCard
            label="Meeting Attendance"
            value={
              groupDash.attendanceRate !== undefined
                ? `${groupDash.attendanceRate}%`
                : '—'
            }
            hint={
              groupDash.attendanceRate !== undefined
                ? 'Latest recorded roll'
                : 'No attendance recorded yet'
            }
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Upcoming Meetings
              </h2>
              <Link
                to="/meetings"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage meetings
              </Link>
            </div>
            {meetings.length === 0 ? (
              <EmptyState
                title="No scheduled meetings"
                description="Create a meeting to track attendance and record minutes."
              />
            ) : (
              <div className="space-y-3">
                {meetings.map((m) => (
                  <Link
                    key={m.id}
                    to={`/meetings/${m.id}`}
                    className="block rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 hover:bg-emerald-50"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-emerald-950">{m.title}</p>
                      <StatusBadge label={m.status} tone="green" />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {formatDateTime(m.meetingDate)} • {m.location || 'Venue TBA'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Recent Announcements
              </h2>
              <Link
                to="/announcements"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                View all
              </Link>
            </div>
            {announcements.length === 0 ? (
              <EmptyState
                title="No announcements yet"
                description="Publish a notice to keep members informed."
              />
            ) : (
              <div className="space-y-3">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-emerald-100 bg-white p-3.5"
                  >
                    <p className="font-semibold text-emerald-950">{a.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {a.content}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Posted {formatDate(a.createdAt)} by {a.createdBy.fullName}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // CHAIRPERSON & TREASURER DASHBOARD
  if (groupDash) {
    const fin = groupDash.financialSummary;
    const isChair = role === 'CHAIRPERSON';

    return (
      <div className="space-y-6">
        <PageHeader
          title={`${role ? ROLE_LABELS[role] : 'Official'} Dashboard`}
          subtitle={`${groupDash.group.name} • ${groupDash.group.totalMembers} active members`}
          actions={
            <>
              <Link
                to="/contributions"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Record Contribution
              </Link>
              <Link
                to={isChair ? '/loans' : '/repayments'}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                {isChair ? 'Review Loans' : 'Record Repayment'}
              </Link>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Contributions"
            value={formatMoney(fin.totalContributions, groupDash.group.currency)}
            hint={
              fin.contributionsThisMonth
                ? `This month: ${formatMoney(fin.contributionsThisMonth, groupDash.group.currency)}`
                : undefined
            }
            icon={<PiggyBank className="h-5 w-5" />}
          />
          <StatCard
            label="Cash Balance"
            value={formatMoney(fin.cashBalance, groupDash.group.currency)}
            hint="Available group balance"
            icon={<Wallet className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Outstanding Loans"
            value={formatMoney(fin.outstandingLoans, groupDash.group.currency)}
            hint={`Disbursed: ${formatMoney(fin.totalLoansDisbursed, groupDash.group.currency)}`}
            icon={<HandCoins className="h-5 w-5" />}
            accent="amber"
          />
          {isChair ? (
            <StatCard
              label="Pending Loan Requests"
              value={String(groupDash.pendingLoanApplications)}
              hint="Awaiting Chairperson decision"
              icon={<AlertCircle className="h-5 w-5" />}
              accent={groupDash.pendingLoanApplications > 0 ? 'amber' : 'emerald'}
            />
          ) : (
            <StatCard
              label="Contribution Arrears"
              value={formatMoney(
                fin.contributionArrears ?? '0.00',
                groupDash.group.currency,
              )}
              hint={`Repayments: ${formatMoney(fin.totalRepayments, groupDash.group.currency)}`}
              icon={<AlertCircle className="h-5 w-5" />}
              accent="rose"
            />
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Recent Contributions
              </h2>
              <Link
                to="/contributions"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                View all
              </Link>
            </div>
            {groupDash.recentContributions.length === 0 ? (
              <EmptyState
                title="No contributions recorded yet"
                description="Contributions recorded by the Treasurer will appear here."
              />
            ) : (
              <div className="divide-y divide-emerald-100">
                {groupDash.recentContributions.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-emerald-950">
                        {c.member.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(c.contributionDate)} • {c.paymentMethod}
                      </p>
                    </div>
                    <span className="money text-sm font-bold text-emerald-700">
                      {formatMoney(c.amount, c.currency || groupDash.group.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-emerald-950">
                Recent Loan Applications
              </h2>
              <Link
                to="/loans"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage loans
              </Link>
            </div>
            {groupDash.recentLoanApplications.length === 0 ? (
              <EmptyState
                title="No loan applications"
                description="Member loan requests appear here for review."
              />
            ) : (
              <div className="divide-y divide-emerald-100">
                {groupDash.recentLoanApplications.map((loan) => (
                  <Link
                    key={loan.id}
                    to={`/loans/${loan.id}`}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0 hover:bg-emerald-50/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-emerald-950">
                        {loan.member.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {loan.purpose} • {loan.repaymentPeriod} months
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="money text-sm font-bold text-emerald-950">
                        {formatMoney(loan.amount, groupDash.group.currency)}
                      </p>
                      <StatusBadge
                        label={loan.status}
                        tone={loanStatusTone(loan.status)}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  return null;
}
