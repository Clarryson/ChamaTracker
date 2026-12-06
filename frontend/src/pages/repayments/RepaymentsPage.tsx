import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Plus } from 'lucide-react';
import { ApiError, loansApi, repaymentsApi, reportsApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { DEMO_LOANS, DEMO_REPAYMENTS } from '@/data/demoData';
import type { Loan, LoanRepayment, PaymentMethod } from '@/types/api.types';
import { formatDate, toInputDate } from '@/utils/date';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from '@/utils/money';
import { canRecordRepayments, isFinancialOfficial } from '@/utils/permissions';

export function RepaymentsPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const currency = group?.currency || 'KES';
  const canRecord = canRecordRepayments(user?.role);
  const canViewAll = isFinancialOfficial(user?.role);

  const [repayments, setRepayments] = useState<LoanRepayment[]>([]);
  const [activeLoans, setActiveLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => toInputDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MPESA');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        const active = DEMO_LOANS.filter((l) => l.status === 'ACTIVE');
        setActiveLoans(active);
        setRepayments(
          canViewAll
            ? DEMO_REPAYMENTS
            : DEMO_REPAYMENTS.filter((r) => r.memberName === user?.fullName),
        );
        return;
      }

      if (canViewAll) {
        const [repReport, loanRes] = await Promise.all([
          reportsApi.getRepaymentsReport(groupId),
          loansApi.listGroup(groupId, { status: 'ACTIVE', limit: 50 }),
        ]);
        setRepayments(repReport.items);
        setActiveLoans(loanRes.data);
      } else {
        const myLoans = await loansApi.getMine({ page: 1, limit: 20 });
        setActiveLoans(myLoans.data.filter((l) => l.status === 'ACTIVE'));
        const allMyReps = await Promise.all(
          myLoans.data.map((l) => loansApi.getRepayments(l.id).catch(() => [])),
        );
        setRepayments(allMyReps.flat());
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load loan repayments.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemoMode, canViewAll]);

  async function handleRecord(e: FormEvent) {
    e.preventDefault();
    if (!selectedLoanId) return;
    if (!isValidPositiveMoney(amount)) {
      showToast('Enter a valid positive repayment amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        amount: toDecimalString(amount),
        paymentDate,
        paymentMethod,
        reference: reference.trim() || undefined,
      };
      if (isDemoMode) {
        const target = activeLoans.find((l) => l.id === selectedLoanId);
        const created: LoanRepayment = {
          id: `rep-${Date.now()}`,
          loanId: selectedLoanId,
          memberName: target?.member.fullName || 'Member',
          amount: payload.amount,
          paymentDate: payload.paymentDate,
          paymentMethod: payload.paymentMethod,
          reference: payload.reference || null,
          status: 'RECORDED',
        };
        setRepayments((prev) => [created, ...prev]);
        showToast('Repayment recorded (Demo Preview)', 'success');
        setModalOpen(false);
        setAmount('');
        setReference('');
        return;
      }

      await repaymentsApi.record(selectedLoanId, payload);
      showToast('Repayment recorded and balance updated', 'success');
      setModalOpen(false);
      setAmount('');
      setReference('');
      void loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to record repayment.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loan Repayments"
        subtitle="Record repayments against active loans and inspect repayment history"
        actions={
          canRecord ? (
            <button
              type="button"
              disabled={activeLoans.length === 0}
              onClick={() => {
                setSelectedLoanId(activeLoans[0]?.id || '');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Record Repayment
            </button>
          ) : null
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      {loading ? (
        <LoadingState message="Loading repayment records..." />
      ) : repayments.length === 0 ? (
        <EmptyState
          title="No repayments recorded yet"
          description="Loan repayments will appear here once recorded by the Treasurer."
          icon={<CreditCard className="h-6 w-6" />}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                <tr>
                  <th className="px-4 py-3">Member / Loan</th>
                  <th className="px-4 py-3">Payment Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Method &amp; Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Loan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {repayments.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3.5 font-semibold text-emerald-950">
                      {r.memberName || `Loan ${r.loanId.slice(0, 8)}`}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatDate(r.paymentDate)}
                    </td>
                    <td className="money px-4 py-3.5 font-bold text-emerald-700">
                      {formatMoney(r.amount, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {r.paymentMethod}
                      {r.reference ? ` • ${r.reference}` : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge label={r.status} tone="green" />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/loans/${r.loanId}`}
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        View Loan →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Loan Repayment"
        subtitle="Select an active loan and enter the repayment received"
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Active Loan *
            </label>
            <select
              required
              value={selectedLoanId}
              onChange={(e) => setSelectedLoanId(e.target.value)}
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            >
              {activeLoans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.member.fullName} — Bal:{' '}
                  {formatMoney(l.outstandingBalance || l.amount, currency)}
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
                placeholder="2500.00"
                className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Method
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
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Reference
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="REPAY-001"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Repayment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
