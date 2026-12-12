import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Eye,
  HandCoins,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { ApiError, loansApi } from '@/api';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
  loanStatusTone,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Loan, LoanStatus, PaginationMeta } from '@/types/api.types';
import { formatDate } from '@/utils/date';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from '@/utils/money';
import {
  canApproveOrRejectLoans,
  canDisburseLoans,
  isOfficial,
} from '@/utils/permissions';

export function LoansPage() {
  const { user, group } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const currency = group?.currency || 'KES';
  const role = user?.role ?? null;

  const showGroupTab = isOfficial(role);
  const canApprove = canApproveOrRejectLoans(role);
  const canDisburse = canDisburseLoans(role);

  const [tab, setTab] = useState<'mine' | 'group'>(
    showGroupTab ? 'group' : 'mine',
  );
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loans, setLoans] = useState<Loan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Apply modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [amount, setAmount] = useState('10000.00');
  const [repaymentPeriod, setRepaymentPeriod] = useState('5');
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Approve / Reject modal
  const [approveTarget, setApproveTarget] = useState<Loan | null>(null);
  const [interestRate, setInterestRate] = useState('5.00');
  const [approvePeriod, setApprovePeriod] = useState('5');
  const [comments, setComments] = useState('');

  const [rejectTarget, setRejectTarget] = useState<Loan | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Disburse confirmation
  const [disburseTarget, setDisburseTarget] = useState<Loan | null>(null);
  const [disbursing, setDisbursing] = useState(false);

  async function loadLoans(page = 1) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (tab === 'group' && showGroupTab) {
        const res = await loansApi.listGroup(groupId, {
          page,
          limit: 10,
          status: (statusFilter as LoanStatus) || undefined,
        });
        setLoans(res.data);
        setMeta(res.meta);
      } else {
        const res = await loansApi.getMine({ page, limit: 10 });
        setLoans(res.data);
        setMeta(res.meta);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load loan records.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLoans(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, statusFilter, groupId, user?.id]);

  async function handleApply(e: FormEvent) {
    e.preventDefault();
    if (!isValidPositiveMoney(amount)) {
      showToast('Loan amount must be a positive monetary value.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        amount: toDecimalString(amount),
        purpose: purpose.trim(),
        repaymentPeriod: Number(repaymentPeriod) || 1,
      };
      await loansApi.apply(groupId, payload);
      showToast('Loan application submitted for review', 'success');
      setApplyOpen(false);
      setPurpose('');
      void loadLoans(1);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Unable to submit loan application.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(e: FormEvent) {
    e.preventDefault();
    if (!approveTarget) return;
    setSubmitting(true);
    try {
      const payload = {
        interestRate: toDecimalString(interestRate),
        repaymentPeriod: Number(approvePeriod) || approveTarget.repaymentPeriod,
        comments: comments.trim() || undefined,
      };
      await loansApi.approve(approveTarget.id, payload);
      showToast('Loan application approved', 'success');
      setApproveTarget(null);
      void loadLoans(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to approve loan.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReject(e: FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      await loansApi.reject(rejectTarget.id, { reason: rejectReason.trim() });
      showToast('Loan application rejected', 'info');
      setRejectTarget(null);
      void loadLoans(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to reject loan.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDisburse() {
    if (!disburseTarget) return;
    setDisbursing(true);
    try {
      await loansApi.disburse(disburseTarget.id);
      showToast('Loan disbursed and activated', 'success');
      setDisburseTarget(null);
      void loadLoans(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to disburse loan.',
        'error',
      );
    } finally {
      setDisbursing(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loans"
        subtitle="Apply for loans, track approval status, record disbursements, and inspect schedules"
        actions={
          <button
            type="button"
            onClick={() => setApplyOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Apply for Loan
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-3">
        <div role="tablist" aria-label="Loan views" className="flex flex-wrap gap-2">
          {showGroupTab ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'group'}
              onClick={() => setTab('group')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'group'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              Group Loan Applications
            </button>
          ) : null}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mine'}
            onClick={() => setTab('mine')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'mine'
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-emerald-900 hover:bg-emerald-50'
            }`}
          >
            My Loans
          </button>
        </div>

        <div>
          <label htmlFor="loan-status-filter" className="sr-only">
            Filter loans by status
          </label>
          <select
            id="loan-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-950 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => loadLoans(1)} /> : null}

      {loading ? (
        <LoadingState message="Loading loan records..." />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No loan records found"
          description="Submit a loan application or adjust the status filter."
          icon={<HandCoins className="h-6 w-6" />}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                <tr>
                  <th scope="col" className="px-4 py-3">Applicant</th>
                  <th scope="col" className="px-4 py-3">Purpose</th>
                  <th scope="col" className="px-4 py-3">Amount</th>
                  <th scope="col" className="px-4 py-3">Terms</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Applied</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {loans.map((loan) => {
                  const isSelfLoan = loan.member.userId === user?.id;
                  return (
                    <tr key={loan.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3.5 font-semibold text-emerald-950">
                        {loan.member.fullName}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                        {loan.purpose}
                      </td>
                      <td className="money px-4 py-3.5 font-bold text-emerald-900">
                        {formatMoney(loan.amount, loan.currency || currency)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {loan.interestRate}% • {loan.repaymentPeriod} mos
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          label={loan.status}
                          tone={loanStatusTone(loan.status)}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {formatDate(loan.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/loans/${loan.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Details
                          </Link>

                          {canApprove && loan.status === 'PENDING' && !isSelfLoan ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setApproveTarget(loan);
                                  setInterestRate(loan.interestRate || '5.00');
                                  setApprovePeriod(String(loan.repaymentPeriod));
                                  setComments('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTarget(loan);
                                  setRejectReason('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject
                              </button>
                            </>
                          ) : null}

                          {canDisburse && loan.status === 'APPROVED' ? (
                            <button
                              type="button"
                              onClick={() => setDisburseTarget(loan)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              Disburse
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPageChange={(p) => loadLoans(p)} />
        </Card>
      )}

      {/* Apply for Loan Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for a Chama Loan"
        subtitle="Your application will be reviewed by the Chairperson"
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loan-apply-amount"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Requested Amount ({currency}) *
              </label>
              <input
                id="loan-apply-amount"
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="10000.00"
                className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label
                htmlFor="loan-apply-period"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Repayment Period (Months) *
              </label>
              <input
                id="loan-apply-period"
                type="number"
                required
                min={1}
                max={60}
                value={repaymentPeriod}
                onChange={(e) => setRepaymentPeriod(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="loan-apply-purpose"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Loan Purpose *
            </label>
            <textarea
              id="loan-apply-purpose"
              rows={3}
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. School fees, business stock expansion..."
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApplyOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title="Approve Loan Application"
        subtitle={
          approveTarget
            ? `${approveTarget.member.fullName} — ${formatMoney(approveTarget.amount, currency)}`
            : ''
        }
      >
        <form onSubmit={handleApprove} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loan-approve-rate"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Interest Rate (%) *
              </label>
              <input
                id="loan-approve-rate"
                type="text"
                inputMode="decimal"
                required
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label
                htmlFor="loan-approve-period"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Repayment Period (Months) *
              </label>
              <input
                id="loan-approve-period"
                type="number"
                required
                min={1}
                value={approvePeriod}
                onChange={(e) => setApprovePeriod(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="loan-approve-comments"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Approval Comments
            </label>
            <textarea
              id="loan-approve-comments"
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Approved according to group policy"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApproveTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Approving...' : 'Approve Loan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Loan Application"
        subtitle={
          rejectTarget
            ? `${rejectTarget.member.fullName} — ${formatMoney(rejectTarget.amount, currency)}`
            : ''
        }
      >
        <form onSubmit={handleReject} className="space-y-4">
          <div>
            <label
              htmlFor="loan-reject-reason"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Rejection Reason *
            </label>
            <textarea
              id="loan-reject-reason"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this application is declined..."
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? 'Rejecting...' : 'Reject Loan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(disburseTarget)}
        onClose={() => setDisburseTarget(null)}
        onConfirm={handleConfirmDisburse}
        title="Confirm Loan Disbursement"
        message={
          disburseTarget
            ? `Disburse ${formatMoney(disburseTarget.amount, currency)} to ${disburseTarget.member.fullName}? This activates the loan and starts its repayment schedule.`
            : ''
        }
        confirmLabel="Disburse Loan"
        tone="primary"
        loading={disbursing}
      />
    </div>
  );
}
