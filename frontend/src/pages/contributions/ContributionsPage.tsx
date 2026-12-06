import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Edit3,
  PiggyBank,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { ApiError, contributionsApi, membersApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  DEMO_ARREARS,
  DEMO_CONTRIBUTION_SUMMARY,
  DEMO_CONTRIBUTIONS,
  DEMO_MEMBERS,
} from '@/data/demoData';
import type {
  Contribution,
  ContributionArrearsItem,
  ContributionSummary,
  ContributionType,
  GroupMember,
  PaginationMeta,
  PaymentMethod,
} from '@/types/api.types';
import { formatDate, toInputDate } from '@/utils/date';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from '@/utils/money';
import {
  canRecordContributions,
  canViewAllContributions,
} from '@/utils/permissions';

type TabKey = 'mine' | 'group' | 'arrears';

export function ContributionsPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const currency = group?.currency || 'KES';
  const role = user?.role ?? null;

  const canViewAll = canViewAllContributions(role);
  const canRecord = canRecordContributions(role);

  const [tab, setTab] = useState<TabKey>(canViewAll ? 'group' : 'mine');
  const [items, setItems] = useState<Contribution[]>([]);
  const [arrears, setArrears] = useState<ContributionArrearsItem[]>([]);
  const [summary, setSummary] = useState<ContributionSummary | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Record contribution modal
  const [recordOpen, setRecordOpen] = useState(false);
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState(group?.contributionAmount || '2000.00');
  const [contributionDate, setContributionDate] = useState(() => toInputDate());
  const [contributionType, setContributionType] =
    useState<ContributionType>('MONTHLY');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MPESA');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Correction modal
  const [correctTarget, setCorrectTarget] = useState<Contribution | null>(null);
  const [correctAmount, setCorrectAmount] = useState('');
  const [correctReason, setCorrectReason] = useState('');

  async function loadData(page = 1) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        if (canViewAll) {
          setSummary(DEMO_CONTRIBUTION_SUMMARY);
          setMembers(DEMO_MEMBERS);
        }
        if (tab === 'arrears') {
          setArrears(DEMO_ARREARS);
          setMeta({ page: 1, limit: 10, total: DEMO_ARREARS.length, totalPages: 1 });
        } else if (tab === 'group') {
          setItems(DEMO_CONTRIBUTIONS);
          setMeta({
            page: 1,
            limit: 10,
            total: DEMO_CONTRIBUTIONS.length,
            totalPages: 1,
          });
        } else {
          const mine = DEMO_CONTRIBUTIONS.filter(
            (c) =>
              c.member.fullName
                .toLowerCase()
                .includes((user?.fullName || '').toLowerCase()) ||
              c.member.id === 'mem-004',
          );
          setItems(mine);
          setMeta({ page: 1, limit: 10, total: mine.length, totalPages: 1 });
        }
        return;
      }

      if (canViewAll) {
        const [sum, memRes] = await Promise.all([
          contributionsApi.getSummary(groupId).catch(() => null),
          membersApi.list(groupId, { page: 1, limit: 100 }).catch(() => null),
        ]);
        setSummary(sum);
        if (memRes) setMembers(memRes.data);
      }

      if (tab === 'arrears' && canViewAll) {
        const res = await contributionsApi.getArrears(groupId, {
          page,
          limit: 10,
        });
        setArrears(res.data);
        setMeta(res.meta);
      } else if (tab === 'group' && canViewAll) {
        const res = await contributionsApi.listGroup(groupId, {
          page,
          limit: 10,
        });
        setItems(res.data);
        setMeta(res.meta);
      } else {
        const res = await contributionsApi.getMine({ page, limit: 10 });
        setItems(res.data);
        setMeta(res.meta);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load contribution records.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, groupId, isDemoMode]);

  async function handleRecord(e: FormEvent) {
    e.preventDefault();
    if (!isValidPositiveMoney(amount)) {
      showToast('Amount must be a positive monetary value.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        memberId,
        amount: toDecimalString(amount),
        contributionDate,
        contributionType,
        paymentMethod,
        reference: reference.trim() || undefined,
      };
      if (isDemoMode) {
        const chosen = members.find((m) => m.id === memberId);
        const created: Contribution = {
          id: `con-${Date.now()}`,
          member: {
            id: memberId,
            fullName: chosen?.user.fullName || 'Member',
          },
          amount: payload.amount,
          currency,
          contributionDate: payload.contributionDate,
          contributionType: payload.contributionType,
          paymentMethod: payload.paymentMethod,
          reference: payload.reference || null,
          status: 'RECORDED',
        };
        setItems((prev) => [created, ...prev]);
        showToast('Contribution recorded (Demo Preview)', 'success');
        setRecordOpen(false);
        setReference('');
        return;
      }

      await contributionsApi.record(groupId, payload);
      showToast('Contribution recorded successfully', 'success');
      setRecordOpen(false);
      setReference('');
      void loadData(1);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Failed to record contribution.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCorrect(e: FormEvent) {
    e.preventDefault();
    if (!correctTarget) return;
    if (!isValidPositiveMoney(correctAmount)) {
      showToast('Corrected amount must be greater than zero.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const nextAmt = toDecimalString(correctAmount);
      if (isDemoMode) {
        setItems((prev) =>
          prev.map((c) =>
            c.id === correctTarget.id
              ? { ...c, amount: nextAmt, status: 'CORRECTED' }
              : c,
          ),
        );
        showToast('Contribution corrected (Demo Preview)', 'success');
        setCorrectTarget(null);
        return;
      }

      await contributionsApi.correct(correctTarget.id, {
        amount: nextAmt,
        reason: correctReason.trim() || undefined,
      });
      showToast('Contribution record updated', 'success');
      setCorrectTarget(null);
      void loadData(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Failed to correct contribution.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contributions"
        subtitle="Track savings deposits, payment references, and group contribution arrears"
        actions={
          canRecord ? (
            <button
              type="button"
              onClick={() => {
                setMemberId(members[0]?.id || '');
                setRecordOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Record Contribution
            </button>
          ) : null
        }
      />

      {canViewAll && summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Collected"
            value={formatMoney(summary.totalCollected, summary.currency)}
            icon={<PiggyBank className="h-5 w-5" />}
          />
          <StatCard
            label="This Month"
            value={formatMoney(summary.collectedThisMonth, summary.currency)}
            icon={<TrendingUp className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Expected Total"
            value={formatMoney(summary.expectedTotal, summary.currency)}
            icon={<PiggyBank className="h-5 w-5" />}
          />
          <StatCard
            label="Total Arrears"
            value={formatMoney(summary.totalArrears, summary.currency)}
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-3">
        {canViewAll ? (
          <button
            type="button"
            onClick={() => setTab('group')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'group'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-emerald-900 hover:bg-emerald-50'
            }`}
          >
            All Group Contributions
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setTab('mine')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'mine'
              ? 'bg-emerald-700 text-white'
              : 'bg-white text-emerald-900 hover:bg-emerald-50'
          }`}
        >
          My Contributions
        </button>
        {canViewAll ? (
          <button
            type="button"
            onClick={() => setTab('arrears')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'arrears'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-emerald-900 hover:bg-emerald-50'
            }`}
          >
            Contribution Arrears
          </button>
        ) : null}
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => loadData(1)} /> : null}

      {loading ? (
        <LoadingState message="Loading contribution records..." />
      ) : tab === 'arrears' ? (
        arrears.length === 0 ? (
          <EmptyState
            title="Zero contribution arrears"
            description="All members are currently up to date on expected contributions."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Expected</th>
                    <th className="px-4 py-3">Paid</th>
                    <th className="px-4 py-3">Arrears</th>
                    <th className="px-4 py-3">Periods Missed</th>
                    <th className="px-4 py-3">Last Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {arrears.map((row) => (
                    <tr key={row.memberId} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-emerald-950">
                          {row.fullName}
                        </p>
                        <p className="text-xs text-slate-500">{row.email}</p>
                      </td>
                      <td className="money px-4 py-3.5">
                        {formatMoney(row.expectedAmount, currency)}
                      </td>
                      <td className="money px-4 py-3.5 text-emerald-700">
                        {formatMoney(row.paidAmount, currency)}
                      </td>
                      <td className="money px-4 py-3.5 font-bold text-amber-700">
                        {formatMoney(row.arrearsAmount, currency)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          label={`${row.periodsMissed} period(s)`}
                          tone="amber"
                        />
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {formatDate(row.lastContributionDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={(p) => loadData(p)} />
          </Card>
        )
      ) : items.length === 0 ? (
        <EmptyState
          title="No contributions found"
          description="Recorded member contributions will appear here."
          icon={<PiggyBank className="h-6 w-6" />}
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
                  <th className="px-4 py-3">Method &amp; Ref</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  {canRecord ? <th className="px-4 py-3 text-right">Action</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3.5 font-semibold text-emerald-950">
                      {c.member.fullName}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatDate(c.contributionDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge label={c.contributionType} tone="teal" />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {c.paymentMethod}
                      </span>
                      {c.reference ? ` • ${c.reference}` : ''}
                    </td>
                    <td className="money px-4 py-3.5 font-bold text-emerald-800">
                      {formatMoney(c.amount, c.currency || currency)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={c.status}
                        tone={c.status === 'RECORDED' ? 'green' : 'amber'}
                      />
                    </td>
                    {canRecord ? (
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectTarget(c);
                            setCorrectAmount(c.amount);
                            setCorrectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Correct
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPageChange={(p) => loadData(p)} />
        </Card>
      )}

      {/* Record Contribution Modal */}
      <Modal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Record Contribution"
        subtitle="Enter member payment details using exact decimal amounts"
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Member *
            </label>
            <select
              required
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="" disabled>
                Select member...
              </option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.user.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Amount ({currency}) *
              </label>
              <input
                type="text"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="2000.00"
                className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Contribution Date *
              </label>
              <input
                type="date"
                required
                value={contributionDate}
                onChange={(e) => setContributionDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Contribution Type
              </label>
              <select
                value={contributionType}
                onChange={(e) =>
                  setContributionType(e.target.value as ContributionType)
                }
                className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              >
                <option value="MONTHLY">MONTHLY</option>
                <option value="WEEKLY">WEEKLY</option>
                <option value="REGISTRATION">REGISTRATION</option>
                <option value="SPECIAL">SPECIAL</option>
                <option value="PENALTY">PENALTY</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              >
                <option value="MPESA">M-Pesa Reference</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Receipt / Transaction Reference
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. CASH-001 or SLK892AB12"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Contribution'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Correction Modal */}
      <Modal
        open={Boolean(correctTarget)}
        onClose={() => setCorrectTarget(null)}
        title="Correct Contribution Record"
        subtitle={
          correctTarget
            ? `Audited correction for ${correctTarget.member.fullName}`
            : ''
        }
      >
        <form onSubmit={handleCorrect} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Corrected Amount ({currency}) *
            </label>
            <input
              type="text"
              required
              value={correctAmount}
              onChange={(e) => setCorrectAmount(e.target.value)}
              className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Audit Reason *
            </label>
            <textarea
              rows={2}
              required
              value={correctReason}
              onChange={(e) => setCorrectReason(e.target.value)}
              placeholder="Explain why this financial record is being corrected..."
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrectTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Updating...' : 'Apply Correction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
