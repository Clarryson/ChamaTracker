import { useEffect, useState, type FormEvent } from 'react';
import { Building2, MapPin, Save, Settings2, ShieldCheck } from 'lucide-react';
import { ApiError, groupsApi } from '@/api';
import {
  Card,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type {
  ContributionFrequency,
  Group,
  GroupSettings,
} from '@/types/api.types';
import { formatDate } from '@/utils/date';
import {
  formatMoney,
  isValidPositiveMoney,
  toDecimalString,
} from '@/utils/money';
import { canManageGroup } from '@/utils/permissions';

export function GroupPage() {
  const { user, group: contextGroup, refreshUser, refreshGroup } = useAuth();
  const { showToast } = useToast();

  const role = user?.role ?? null;
  const isChairperson = canManageGroup(role);
  const groupId = user?.groupId || contextGroup?.id || null;

  const [groupData, setGroupData] = useState<Group | null>(contextGroup);
  const [settings, setSettings] = useState<GroupSettings | null>(null);
  const [loading, setLoading] = useState(Boolean(groupId));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create/Edit Group Form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [currency, setCurrency] = useState('KES');
  const [contributionAmount, setContributionAmount] = useState('2000.00');
  const [contributionFrequency, setContributionFrequency] =
    useState<ContributionFrequency>('MONTHLY');

  // Settings form
  const [defaultInterestRate, setDefaultInterestRate] = useState('5.00');
  const [maxLoanMultiplier, setMaxLoanMultiplier] = useState('3.00');
  const [maxRepaymentPeriodMonths, setMaxRepaymentPeriodMonths] = useState('12');
  const [lateContributionPenalty, setLateContributionPenalty] =
    useState('200.00');
  const [allowAdvanceRepayment, setAllowAdvanceRepayment] = useState(false);

  function hydrateForms(g: Group, s?: GroupSettings | null) {
    setName(g.name);
    setDescription(g.description || '');
    setLocation(g.location || '');
    setRegistrationNumber(g.registrationNumber || '');
    setCurrency(g.currency || 'KES');
    setContributionAmount(g.contributionAmount);
    setContributionFrequency(g.contributionFrequency);

    if (s) {
      setDefaultInterestRate(s.defaultInterestRate);
      setMaxLoanMultiplier(s.maxLoanMultiplier);
      setMaxRepaymentPeriodMonths(String(s.maxRepaymentPeriodMonths));
      setLateContributionPenalty(s.lateContributionPenalty);
      setAllowAdvanceRepayment(s.allowAdvanceRepayment);
    }
  }

  useEffect(() => {
    if (!groupId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [g, s] = await Promise.all([
          groupsApi.getById(groupId),
          groupsApi.getSettings(groupId).catch(() => null),
        ]);
        if (cancelled) return;
        setGroupData(g);
        setSettings(s);
        hydrateForms(g, s);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load chama group information.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [groupId]);

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidPositiveMoney(contributionAmount)) {
      setError('Contribution amount must be a valid positive decimal.');
      return;
    }

    setSaving(true);
    try {
      const created = await groupsApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        registrationNumber: registrationNumber.trim() || undefined,
        currency: currency.trim().toUpperCase() || 'KES',
        contributionAmount: toDecimalString(contributionAmount),
        contributionFrequency,
      });
      setGroupData(created);
      await refreshUser();
      showToast('Chama created! You are now the Chairperson.', 'success');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not create chama group.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateGroup(e: FormEvent) {
    e.preventDefault();
    if (!groupId) return;
    setError(null);
    if (!isValidPositiveMoney(contributionAmount)) {
      setError('Expected contribution must be a valid positive decimal.');
      return;
    }
    setSaving(true);
    try {
      const updated = await groupsApi.update(groupId, {
        name: name.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        registrationNumber: registrationNumber.trim() || undefined,
        contributionAmount: toDecimalString(contributionAmount),
        contributionFrequency,
      });
      setGroupData(updated);
      await refreshGroup();
      showToast('Group information updated', 'success');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update group.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateSettings(e: FormEvent) {
    e.preventDefault();
    if (!groupId) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await groupsApi.updateSettings(groupId, {
        contributionAmount: toDecimalString(contributionAmount),
        contributionFrequency,
        defaultInterestRate: toDecimalString(defaultInterestRate),
        maxLoanMultiplier: toDecimalString(maxLoanMultiplier),
        maxRepaymentPeriodMonths: Number(maxRepaymentPeriodMonths) || 12,
        allowAdvanceRepayment,
        lateContributionPenalty: toDecimalString(lateContributionPenalty),
      });
      setSettings(updated);
      showToast('Group policy settings updated', 'success');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update group settings.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingState message="Loading chama details..." />;
  }

  // No group yet -> Create Group form
  if (!groupId || !groupData) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          title="Create a Chama"
          subtitle="Set up your savings group. As creator, you will be assigned the Chairperson role."
        />
        {error ? (
          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>
        ) : null}
        <Card className="p-6">
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <div>
              <label
                htmlFor="create-group-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Chama Name *
              </label>
              <input
                id="create-group-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Unity Savings Group"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="create-group-desc"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Description
              </label>
              <textarea
                id="create-group-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="A community savings group..."
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="create-group-location"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Location
                </label>
                <input
                  id="create-group-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Embu, Kenya"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="create-group-reg"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Registration Number (Optional)
                </label>
                <input
                  id="create-group-reg"
                  type="text"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="DSD/EMB/2026/001"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="create-group-currency"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Currency
                </label>
                <input
                  id="create-group-currency"
                  type="text"
                  required
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm uppercase outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="create-group-amount"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Expected Contribution *
                </label>
                <input
                  id="create-group-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  placeholder="2000.00"
                  className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="create-group-freq"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Frequency *
                </label>
                <select
                  id="create-group-freq"
                  value={contributionFrequency}
                  onChange={(e) =>
                    setContributionFrequency(
                      e.target.value as ContributionFrequency,
                    )
                  }
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Creating...' : 'Create Chama Group'}
            </button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={groupData.name}
        subtitle="Group profile, contribution terms, and chama governance policies"
        actions={<StatusBadge label={groupData.status || 'ACTIVE'} tone="green" />}
      />

      {error ? <ErrorBanner message={error} /> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-emerald-950">
              Group Information
            </h2>
          </div>

          {isChairperson ? (
            <form onSubmit={handleUpdateGroup} className="space-y-4">
              <div>
                <label
                  htmlFor="edit-group-name"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Chama Name
                </label>
                <input
                  id="edit-group-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-group-desc"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Description
                </label>
                <textarea
                  id="edit-group-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-group-location"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Location
                  </label>
                  <input
                    id="edit-group-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-group-reg"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Registration Number
                  </label>
                  <input
                    id="edit-group-reg"
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-group-amount"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Expected Contribution ({groupData.currency})
                  </label>
                  <input
                    id="edit-group-amount"
                    type="text"
                    inputMode="decimal"
                    required
                    value={contributionAmount}
                    onChange={(e) => setContributionAmount(e.target.value)}
                    className="money w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-group-freq"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Contribution Frequency
                  </label>
                  <select
                    id="edit-group-freq"
                    value={contributionFrequency}
                    onChange={(e) =>
                      setContributionFrequency(
                        e.target.value as ContributionFrequency,
                      )
                    }
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="WEEKLY">Weekly</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? 'Saving...' : 'Save Group Info'}
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-sm">
              <p className="leading-relaxed text-slate-700">
                {groupData.description || 'No description provided.'}
              </p>
              <div className="grid gap-4 rounded-xl bg-emerald-50/50 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Location</p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-emerald-950">
                    <MapPin className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    {groupData.location || 'Not specified'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Registration No.</p>
                  <p className="mt-0.5 font-semibold text-emerald-950">
                    {groupData.registrationNumber || 'Unregistered'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Expected Contribution</p>
                  <p className="money mt-0.5 font-bold text-emerald-800">
                    {formatMoney(
                      groupData.contributionAmount,
                      groupData.currency,
                    )}{' '}
                    / {groupData.contributionFrequency.toLowerCase()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Founded On</p>
                  <p className="mt-0.5 font-semibold text-emerald-950">
                    {formatDate(groupData.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-emerald-950">
              Chama Policies
            </h2>
          </div>

          {isChairperson ? (
            <form onSubmit={handleUpdateSettings} className="space-y-3.5">
              <div>
                <label
                  htmlFor="policy-interest"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Default Loan Interest (%)
                </label>
                <input
                  id="policy-interest"
                  type="text"
                  inputMode="decimal"
                  value={defaultInterestRate}
                  onChange={(e) => setDefaultInterestRate(e.target.value)}
                  className="money w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="policy-multiplier"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Max Loan Multiplier (x Savings)
                </label>
                <input
                  id="policy-multiplier"
                  type="text"
                  inputMode="decimal"
                  value={maxLoanMultiplier}
                  onChange={(e) => setMaxLoanMultiplier(e.target.value)}
                  className="money w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="policy-tenure"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Max Repayment Months
                </label>
                <input
                  id="policy-tenure"
                  type="number"
                  min={1}
                  max={60}
                  value={maxRepaymentPeriodMonths}
                  onChange={(e) => setMaxRepaymentPeriodMonths(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="policy-penalty"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Late Penalty ({groupData.currency})
                </label>
                <input
                  id="policy-penalty"
                  type="text"
                  inputMode="decimal"
                  value={lateContributionPenalty}
                  onChange={(e) => setLateContributionPenalty(e.target.value)}
                  className="money w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <label
                htmlFor="policy-advance-repay"
                className="flex items-center gap-2 text-xs font-medium text-slate-700"
              >
                <input
                  id="policy-advance-repay"
                  type="checkbox"
                  checked={allowAdvanceRepayment}
                  onChange={(e) => setAllowAdvanceRepayment(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                Allow advance loan repayments
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-emerald-700 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Update Policies'}
              </button>
            </form>
          ) : settings ? (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-emerald-100 pb-2">
                <span className="text-slate-600">Interest Rate</span>
                <span className="font-semibold">{settings.defaultInterestRate}%</span>
              </div>
              <div className="flex justify-between border-b border-emerald-100 pb-2">
                <span className="text-slate-600">Max Loan Limit</span>
                <span className="font-semibold">{settings.maxLoanMultiplier}x savings</span>
              </div>
              <div className="flex justify-between border-b border-emerald-100 pb-2">
                <span className="text-slate-600">Max Tenure</span>
                <span className="font-semibold">
                  {settings.maxRepaymentPeriodMonths} months
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Late Penalty</span>
                <span className="money font-semibold">
                  {formatMoney(settings.lateContributionPenalty, groupData.currency)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              Policy details are managed by the Chairperson.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
