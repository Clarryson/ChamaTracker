import { useEffect, useState } from 'react';
import {
  Download,
  FileBarChart2,
  HandCoins,
  PiggyBank,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ApiError, reportsApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  DEMO_CONTRIBUTIONS,
  DEMO_LOANS,
  DEMO_MEMBERS,
  DEMO_REPAYMENTS,
  DEMO_REPORT_SUMMARY,
} from '@/data/demoData';
import type {
  Contribution,
  FinancialReportSummary,
  GroupMember,
  Loan,
  LoanRepayment,
} from '@/types/api.types';
import { formatDate } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import { canManageMembers, ROLE_LABELS } from '@/utils/permissions';

type ReportTab = 'summary' | 'contributions' | 'loans' | 'repayments' | 'members';

export function ReportsPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const currency = group?.currency || 'KES';
  const isChairperson = canManageMembers(user?.role);

  const [tab, setTab] = useState<ReportTab>('summary');
  const [summary, setSummary] = useState<FinancialReportSummary | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [repayments, setRepayments] = useState<LoanRepayment[]>([]);
  const [membersReport, setMembersReport] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadReports() {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        setSummary(DEMO_REPORT_SUMMARY);
        setContributions(DEMO_CONTRIBUTIONS);
        setLoans(DEMO_LOANS);
        setRepayments(DEMO_REPAYMENTS);
        setMembersReport(DEMO_MEMBERS);
        return;
      }

      const [sumRes, conRes, loanRes, repRes, memRes] = await Promise.all([
        reportsApi.getFinancialSummary(groupId),
        reportsApi.getContributionsReport(groupId).catch(() => null),
        reportsApi.getLoansReport(groupId).catch(() => null),
        reportsApi.getRepaymentsReport(groupId).catch(() => null),
        isChairperson
          ? reportsApi.getMembersReport(groupId).catch(() => null)
          : Promise.resolve(null),
      ]);
      setSummary(sumRes);
      if (conRes) setContributions(conRes.items);
      if (loanRes) setLoans(loanRes.items);
      if (repRes) setRepayments(repRes.items);
      if (memRes) setMembersReport(memRes.members);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load financial reports.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemoMode, isChairperson]);

  async function handleExport(
    type: 'contributions' | 'loans' | 'repayments' | 'members',
    format: 'csv' | 'json',
  ) {
    try {
      if (isDemoMode) {
        showToast(
          `Demo Preview: Exported ${type}.${format} from sample ledger`,
          'info',
        );
        return;
      }
      const blob = await reportsApi.exportReport(groupId, { type, format });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `chama-${type}-report.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${type} report (${format.toUpperCase()})`, 'success');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to export report.',
        'error',
      );
    }
  }

  const exportType =
    tab === 'summary'
      ? 'contributions'
      : (tab as 'contributions' | 'loans' | 'repayments' | 'members');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports & Summaries"
        subtitle="Authoritative group cash position, contributions, loan portfolio, and exportable statements"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport(exportType, 'csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport(exportType, 'json')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-3">
        {(
          [
            { key: 'summary', label: 'Financial Summary' },
            { key: 'contributions', label: 'Contribution Report' },
            { key: 'loans', label: 'Loan Report' },
            { key: 'repayments', label: 'Repayment Report' },
            ...(isChairperson
              ? [{ key: 'members' as const, label: 'Member Financial Report' }]
              : []),
          ] as Array<{ key: ReportTab; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === item.key
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-emerald-900 hover:bg-emerald-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadReports} /> : null}

      {loading ? (
        <LoadingState message="Compiling authoritative financial reports..." />
      ) : tab === 'summary' && summary ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Contributions"
              value={formatMoney(summary.totalContributions, summary.currency)}
              icon={<PiggyBank className="h-5 w-5" />}
            />
            <StatCard
              label="Cash Balance"
              value={formatMoney(summary.cashBalance, summary.currency)}
              icon={<Wallet className="h-5 w-5" />}
              accent="teal"
            />
            <StatCard
              label="Outstanding Portfolio"
              value={formatMoney(
                summary.outstandingLoanPortfolio,
                summary.currency,
              )}
              hint={`Interest earned: ${formatMoney(summary.totalInterestEarned, summary.currency)}`}
              icon={<HandCoins className="h-5 w-5" />}
              accent="amber"
            />
            <StatCard
              label="Repayments Received"
              value={formatMoney(
                summary.totalRepaymentsReceived,
                summary.currency,
              )}
              hint={`Arrears: ${formatMoney(summary.arrearsTotal, summary.currency)}`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </div>

          {summary.monthlyBreakdown?.length ? (
            <Card className="overflow-hidden">
              <div className="border-b border-emerald-100 px-5 py-4">
                <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
                  <FileBarChart2 className="h-5 w-5 text-emerald-700" />
                  Monthly Cashflow Breakdown
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                    <tr>
                      <th className="px-4 py-3">Month</th>
                      <th className="px-4 py-3">Contributions In</th>
                      <th className="px-4 py-3">Loans Disbursed</th>
                      <th className="px-4 py-3">Repayments In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100">
                    {summary.monthlyBreakdown.map((m) => (
                      <tr key={m.month}>
                        <td className="px-4 py-3 font-semibold text-emerald-950">
                          {m.month}
                        </td>
                        <td className="money px-4 py-3 text-emerald-700">
                          {formatMoney(m.contributions, summary.currency)}
                        </td>
                        <td className="money px-4 py-3 text-amber-700">
                          {formatMoney(m.disbursements, summary.currency)}
                        </td>
                        <td className="money px-4 py-3 text-teal-700">
                          {formatMoney(m.repayments, summary.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </div>
      ) : tab === 'contributions' ? (
        contributions.length === 0 ? (
          <EmptyState
            title="No contribution data"
            description="Contribution report records will appear here."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {contributions.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-semibold">{c.member.fullName}</td>
                      <td className="px-4 py-3">{formatDate(c.contributionDate)}</td>
                      <td className="px-4 py-3">{c.contributionType}</td>
                      <td className="px-4 py-3">{c.paymentMethod}</td>
                      <td className="money px-4 py-3 font-bold text-emerald-700">
                        {formatMoney(c.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : tab === 'loans' ? (
        loans.length === 0 ? (
          <EmptyState
            title="No loan data"
            description="Loan portfolio report records will appear here."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Principal</th>
                    <th className="px-4 py-3">Repaid</th>
                    <th className="px-4 py-3">Outstanding</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {loans.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-semibold">{l.member.fullName}</td>
                      <td className="money px-4 py-3">
                        {formatMoney(l.amount, currency)}
                      </td>
                      <td className="money px-4 py-3 text-emerald-700">
                        {formatMoney(l.totalRepaid ?? '0.00', currency)}
                      </td>
                      <td className="money px-4 py-3 font-bold text-amber-700">
                        {formatMoney(l.outstandingBalance ?? l.amount, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={l.status} tone="green" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : tab === 'repayments' ? (
        repayments.length === 0 ? (
          <EmptyState
            title="No repayment data"
            description="Repayment report records will appear here."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {repayments.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold">
                        {r.memberName || r.loanId}
                      </td>
                      <td className="px-4 py-3">{formatDate(r.paymentDate)}</td>
                      <td className="px-4 py-3">{r.paymentMethod}</td>
                      <td className="money px-4 py-3 font-bold text-emerald-700">
                        {formatMoney(r.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Total Contributed</th>
                  <th className="px-4 py-3">Outstanding Loans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {membersReport.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-semibold">{m.user.fullName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={ROLE_LABELS[m.role]} tone="green" />
                    </td>
                    <td className="money px-4 py-3 text-emerald-700">
                      {formatMoney(m.totalContributed ?? '0.00', currency)}
                    </td>
                    <td className="money px-4 py-3 text-amber-700">
                      {formatMoney(m.outstandingLoans ?? '0.00', currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
