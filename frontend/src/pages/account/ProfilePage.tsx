import { useEffect, useState, type FormEvent } from 'react';
import { Activity, Mail, Phone, Save, UserCircle2 } from 'lucide-react';
import { ApiError, usersApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { UserActivityItem } from '@/types/api.types';
import { formatDateTime } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import { ROLE_LABELS } from '@/utils/permissions';

export function ProfilePage() {
  const { user, group, refreshUser } = useAuth();
  const { showToast } = useToast();
  const currency = group?.currency || 'KES';

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activity, setActivity] = useState<UserActivityItem[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhoneNumber(user?.phoneNumber || '');
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingActivity(true);
      try {
        const res = await usersApi.getMyActivity({ page: 1, limit: 15 });
        if (!cancelled) setActivity(res.data);
      } catch {
        if (!cancelled) setActivity([]);
      } finally {
        if (!cancelled) setLoadingActivity(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await usersApi.updateMe({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
      });
      await refreshUser();
      showToast('Profile updated successfully', 'success');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update profile.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal contact information and inspect your chama activity log"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-bold text-white"
            >
              {user?.fullName?.slice(0, 2).toUpperCase() || 'CT'}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-emerald-950">
                {user?.fullName}
              </h2>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
              <div className="mt-1.5">
                <StatusBadge
                  label={user?.role ? ROLE_LABELS[user.role] : 'No Group'}
                  tone="green"
                />
              </div>
            </div>
          </div>

          {error ? (
            <div className="mt-4">
              <ErrorBanner message={error} />
            </div>
          ) : null}

          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="profile-fullname"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Full Name
              </label>
              <div className="relative">
                <UserCircle2
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                />
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                />
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Phone Number (E.164)
              </label>
              <div className="relative">
                <Phone
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+254712345678"
                  className="w-full rounded-xl border border-emerald-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-emerald-950">
              Personal Activity Log
            </h2>
          </div>

          {loadingActivity ? (
            <LoadingState message="Loading activity..." />
          ) : activity.length === 0 ? (
            <EmptyState
              title="No activity recorded yet"
              description="Your account actions, contributions, and loan updates will appear here."
            />
          ) : (
            <div className="divide-y divide-emerald-100">
              {activity.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-emerald-950">
                        {item.action}
                      </p>
                      <StatusBadge label={item.category} tone="teal" />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {item.description}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  {item.amount ? (
                    <span className="money text-sm font-bold text-emerald-700">
                      {formatMoney(item.amount, currency)}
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
