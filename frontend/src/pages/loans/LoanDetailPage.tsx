import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CreditCard, FileText, Plus, Printer } from 'lucide-react';
import { ApiError, loansApi, repaymentsApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  loanStatusTone,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  DEMO_LOAN_SCHEDULE,
  DEMO_LOANS,
  DEMO_REPAYMENTS,
} from '@/data/demoData';
import type {
  Loan,
  LoanBalance,
  LoanRepayment,
  LoanScheduleItem,
  LoanStatement,
  PaymentMethod,
} from '@/types/api.types';
import { formatDate, toInputDate } from '@/utils/date';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from '@/utils/money';
import { canRecordRepayments } from '@/utils/permissions';

export function LoanDetailPage() {
  const { loanId = '' } = useParams<{ loanId: string }>();
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const currency = group?.currency || 'KES';
  const canRepay = canRecordRepayments(user?.role);

  const [loan, setLoan] = useState<Loan | null>(null);
  const [balance, setBalance] = useState<LoanBalance | null>(null);
  const [repayments, setRepayments] = useState<LoanRepayment[]>([]);
  const [schedule, setSchedule] = useState<LoanScheduleItem[]>([]);
  const [statement, setStatement] = useState<LoanStatement | null>(null);
  const [activeTab, setActiveTab] = useState<
    'schedule' | 'repayments' | 'statement'
  >('schedule');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Record repayment modal
  const [repayOpen, setRepayOpen] = useState(false);
  const [repayAmount, setRepayAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => toInputDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MPESA');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadDetails() {
    if (!loanId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        const found = DEMO_LOANS.find((l) => l.id === loanId) ?? DEMO_LOANS[0];
        const demoBalance: LoanBalance = {
          loanId: found.id,
          principalAmount: found.amount,
          interestAmount: '500.00',
          totalPayable: found.totalPayable || found.amount,
          totalRepaid: found.totalRepaid || '0.00',
          outstandingBalance: found.outstandingBalance || found.amount,
          currency,
        };
        const demoReps = DEMO_REPAYMENTS.filter((r) => r.loanId === found.id);
        setLoan(found);
        setBalance(demoBalance);
        setRepayments(demoReps);
        setSchedule(DEMO_LOAN_SCHEDULE);
        setStatement({
          loan: found,
          balance: demoBalance,
          repayments: demoReps,
          schedule: DEMO_LOAN_SCHEDULE,
        });
        return;
      }

      const [loanRes, balRes, repRes, schedRes, stmtRes] = await Promise.all([
        loansApi.getById(loanId),
        repaymentsApi.getBalance(loanId).catch(() => null),
        loansApi.getRepayments(loanId).catch(() => []),
        loansApi.getSchedule(loanId).catch(() => []),
        repaymentsApi.getStatement(loanId).catch(() => null),
      ]);
      setLoan(loanRes);
      setBalance(balRes);
      setRepayments(repRes);
      setSchedule(schedRes);
      setStatement(stmtRes);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load loan details.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId, isDemoMode]);

  async function handleRecordRepayment(e: FormEvent) {
    e.preventDefault();
    if (!loan) return;
    if (!isValidPositiveMoney(repayAmount)) {
      showToast('Repayment amount must be positive.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        amount: toDecimalString(repayAmount),
        paymentDate,
        paymentMethod,
        reference: reference.trim() || undefined,
      };
      if (isDemoMode) {
        const created: LoanRepayment = {
          id: `rep-${Date.now()}`,
          loanId: loan.id,
          memberName: loan.member.fullName,
          amount: payload.amount,
          paymentDate: payload.paymentDate,
          paymentMethod: payload.paymentMethod,
          reference: payload.reference || null,
          status: 'RECORDED',
        };
        setRepayments((prev) => [created, ...prev]);
        showToast('Repayment recorded (Demo Preview)', 'success');
        setRepayOpen(false);
        setRepayAmount('');
        setReference('');
        return;
      }
      await repaymentsApi.record(loan.id, payload);
      showToast('Loan repayment recorded', 'success');
      setRepayOpen(false);
      setRepayAmount('');
      setReference('');
      void loadDetails();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to record repayment.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState message="Loading loan details..." />;

  return (
    <div className="space-y-6">
      <Link
        to="/loans"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Loans
      </Link>

      {error ? <ErrorBanner message={error} onRetry={loadDetails} /> : null}

      {loan ? (
        <>
          <PageHeader
            title={`Loan — ${loan.member.fullName}`}
            subtitle={`${loan.purpose} • Applied on ${formatDate(loan.createdAt)}`}
            actions={
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={loan.status}
                  tone={loanStatusTone(loan.status)}
                />
                {canRepay && loan.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => setRepayOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <Plus className="h-4 w-4" />
                    Record Repayment
                  </button>
                ) : null}
              </div>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Principal Amount"
              value={formatMoney(
                balance?.principalAmount || loan.amount,
                currency,
              )}
              hint={`${loan.interestRate}% interest • ${loan.repaymentPeriod} mos`}
              icon={<FileText className="h-5 w-5" />}
            />
            <StatCard
              label="Total Payable"
              value={formatMoney(
                balance?.totalPayable || loan.totalPayable || loan.amount,
                currency,
              )}
              icon={<Calendar className="h-5 w-5" />}
              accent="teal"
            />
            <StatCard
              label="Total Repaid"
              value={formatMoney(
                balance?.totalRepaid || loan.totalRepaid || '0.00',
                currency,
              )}
              icon={<CreditCard className="h-5 w-5" />}
            />
            <StatCard
              label="Outstanding Balance"
              value={formatMoney(
                balance?.outstandingBalance ||
                  loan.outstandingBalance ||
                  loan.amount,
                currency,
              )}
              hint="Authoritative server balance"
              icon={<CreditCard className="h-5 w-5" />}
              accent="amber"
            />
          </div>

          <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeTab === 'schedule'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              Repayment Schedule
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('repayments')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeTab === 'repayments'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              Repayment History ({repayments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('statement')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeTab === 'statement'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              Loan Statement
            </button>
          </div>

          {activeTab === 'schedule' ? (
            schedule.length === 0 ? (
              <EmptyState
                title="No repayment schedule yet"
                description="Schedules are generated once a loan is approved or disbursed."
              />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Due Date</th>
                        <th className="px-4 py-3">Principal</th>
                        <th className="px-4 py-3">Interest</th>
                        <th className="px-4 py-3">Total Due</th>
                        <th className="px-4 py-3">Paid</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100">
                      {schedule.map((row) => (
                        <tr key={row.installmentNumber}>
                          <td className="px-4 py-3 font-semibold">
                            {row.installmentNumber}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(row.dueDate)}
                          </td>
                          <td className="money px-4 py-3">
                            {formatMoney(row.principalDue, currency)}
                          </td>
                          <td className="money px-4 py-3">
                            {formatMoney(row.interestDue, currency)}
                          </td>
                          <td className="money px-4 py-3 font-semibold text-emerald-950">
                            {formatMoney(row.totalDue, currency)}
                          </td>
                          <td className="money px-4 py-3 text-emerald-700">
                            {formatMoney(row.paidAmount, currency)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              label={row.status}
                              tone={
                                row.status === 'PAID'
                                  ? 'green'
                                  : row.status === 'OVERDUE'
                                    ? 'red'
                                    : row.status === 'PARTIAL'
                                      ? 'amber'
                                      : 'slate'
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          ) : activeTab === 'repayments' ? (
            repayments.length === 0 ? (
              <EmptyState
                title="No repayments recorded"
                description="Repayments logged by the Treasurer will appear here."
              />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Amount Paid</th>
                        <th className="px-4 py-3">Method &amp; Ref</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100">
                      {repayments.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 text-slate-700">
                            {formatDate(r.paymentDate)}
                          </td>
                          <td className="money px-4 py-3 font-bold text-emerald-700">
                            {formatMoney(r.amount, currency)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {r.paymentMethod}
                            {r.reference ? ` • ${r.reference}` : ''}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge label={r.status} tone="green" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          ) : statement ? (
            <Card className="p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-emerald-950">
                    Official Loan Statement
                  </h2>
                  <p className="text-xs text-slate-500">
                    {statement.loan.member.fullName} • Purpose:{' '}
                    {statement.loan.purpose}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  <Printer className="h-4 w-4" />
                  Print Statement
                </button>
              </div>
              <div className="grid gap-4 rounded-xl bg-emerald-50/50 p-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Principal + Interest</p>
                  <p className="money mt-0.5 font-bold text-emerald-950">
                    {formatMoney(
                      statement.balance.totalPayable,
                      statement.balance.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total Repaid</p>
                  <p className="money mt-0.5 font-bold text-emerald-700">
                    {formatMoney(
                      statement.balance.totalRepaid,
                      statement.balance.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Outstanding Balance</p>
                  <p className="money mt-0.5 font-bold text-amber-700">
                    {formatMoney(
                      statement.balance.outstandingBalance,
                      statement.balance.currency,
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-2 text-xs text-slate-600">
                <p>
                  <strong>Approved By:</strong>{' '}
                  {statement.loan.approvedBy?.fullName || 'Pending / N/A'}
                </p>
                <p>
                  <strong>Disbursed At:</strong>{' '}
                  {formatDate(statement.loan.disbursedAt)}
                </p>
                <p>
                  <strong>Recorded Repayments:</strong>{' '}
                  {statement.repayments.length} transaction(s)
                </p>
              </div>
            </Card>
          ) : (
            <EmptyState
              title="Loan statement unavailable"
              description="Statement details will appear once the loan has been approved and processed."
            />
          )}
        </>
      ) : null}

      <Modal
        open={repayOpen}
        onClose={() => setRepayOpen(false)}
        title="Record Loan Repayment"
        subtitle={
          loan
            ? `${loan.member.fullName} • Outstanding: ${formatMoney(balance?.outstandingBalance || loan.outstandingBalance || loan.amount, currency)}`
            : ''
        }
      >
        <form onSubmit={handleRecordRepayment} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Amount ({currency}) *
              </label>
              <input
                type="text"
                required
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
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
              onClick={() => setRepayOpen(false)}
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
