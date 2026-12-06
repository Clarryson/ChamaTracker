import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, PiggyBank, UserCheck } from 'lucide-react';
import { ApiError, contributionsApi, membersApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { DEMO_CONTRIBUTIONS, DEMO_MEMBERS } from '@/data/demoData';
import type { Contribution, GroupMember } from '@/types/api.types';
import { formatDate } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import { canViewAllContributions, ROLE_LABELS } from '@/utils/permissions';

export function MemberDetailPage() {
  const { memberId = '' } = useParams<{ memberId: string }>();
  const { user, group, isDemoMode } = useAuth();
  const groupId = user?.groupId || group?.id || '';
  const currency = group?.currency || 'KES';
  const showContributions = canViewAllContributions(user?.role);

  const [member, setMember] = useState<GroupMember | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!groupId || !memberId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (isDemoMode) {
          const found =
            DEMO_MEMBERS.find((m) => m.id === memberId) ?? DEMO_MEMBERS[0];
          setMember(found);
          setContributions(
            DEMO_CONTRIBUTIONS.filter((c) => c.member.id === found.id),
          );
          return;
        }
        const [data, conRes] = await Promise.all([
          membersApi.getById(groupId, memberId),
          showContributions
            ? contributionsApi
                .listGroup(groupId, { memberId, page: 1, limit: 25 })
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setMember(data);
          if (conRes) setContributions(conRes.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load member details.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [groupId, memberId, isDemoMode, showContributions]);

  if (loading) return <LoadingState message="Loading member profile..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Members
        </Link>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {member ? (
        <>
          <PageHeader
            title={member.user.fullName}
            subtitle={`Membership ID: ${member.id}`}
            actions={
              <div className="flex items-center gap-2">
                <StatusBadge label={ROLE_LABELS[member.role]} tone="green" />
                <StatusBadge
                  label={member.status}
                  tone={member.status === 'ACTIVE' ? 'teal' : 'amber'}
                />
              </div>
            }
          />

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <h2 className="mb-4 text-base font-bold text-emerald-950">
                Contact &amp; Membership Details
              </h2>
              <div className="space-y-3 text-sm">
                <p className="flex items-center gap-2.5 text-slate-700">
                  <Mail className="h-4 w-4 text-emerald-600" />
                  {member.user.email}
                </p>
                <p className="flex items-center gap-2.5 text-slate-700">
                  <Phone className="h-4 w-4 text-emerald-600" />
                  {member.user.phoneNumber || 'Not provided'}
                </p>
                <p className="flex items-center gap-2.5 text-slate-700">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Joined on {formatDate(member.joinedAt)}
                </p>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-base font-bold text-emerald-950">
                Financial Standing
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-xs font-medium text-emerald-800">
                    Total Contributed
                  </p>
                  <p className="money mt-1 text-lg font-bold text-emerald-950">
                    {formatMoney(member.totalContributed ?? '0.00', currency)}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-4">
                  <p className="text-xs font-medium text-amber-800">
                    Outstanding Loans
                  </p>
                  <p className="money mt-1 text-lg font-bold text-amber-950">
                    {formatMoney(member.outstandingLoans ?? '0.00', currency)}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {showContributions ? (
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-emerald-100 px-5 py-4">
                <PiggyBank className="h-5 w-5 text-emerald-700" />
                <h2 className="text-base font-bold text-emerald-950">
                  Member Contribution History
                </h2>
              </div>
              {contributions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No contributions recorded"
                    description="Contributions recorded for this member will appear here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Method &amp; Ref</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100">
                      {contributions.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(c.contributionDate)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge label={c.contributionType} tone="teal" />
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {c.paymentMethod}
                            {c.reference ? ` • ${c.reference}` : ''}
                          </td>
                          <td className="money px-4 py-3 font-bold text-emerald-700">
                            {formatMoney(c.amount, c.currency || currency)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge label={c.status} tone="green" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
