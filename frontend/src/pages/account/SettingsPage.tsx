import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { ApiError, usersApi } from '@/api';
import { Card, ErrorBanner, PageHeader, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function SettingsPage() {
  const { user, isDemoMode } = useAuth();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(newPassword)) {
      setError(
        'Password must be 8–72 characters with uppercase, lowercase, and a number.',
      );
      return;
    }

    setSaving(true);
    try {
      if (isDemoMode) {
        showToast('Password updated (Demo Preview)', 'success');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        return;
      }
      await usersApi.changePassword({ currentPassword, newPassword });
      showToast('Password changed successfully', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to change password.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        subtitle="Manage your password and inspect account verification status"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-emerald-700" />
            <h2 className="text-lg font-bold text-emerald-950">
              Change Password
            </h2>
          </div>

          {error ? (
            <div className="mb-4">
              <ErrorBanner message={error} />
            </div>
          ) : null}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <h2 className="text-lg font-bold text-emerald-950">
              Security &amp; Verification
            </h2>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/60 p-3.5">
              <span className="text-slate-700">Account Status</span>
              <StatusBadge label={user?.status || 'ACTIVE'} tone="green" />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/60 p-3.5">
              <span className="text-slate-700">Email Verification</span>
              <StatusBadge
                label={user?.isEmailVerified ? 'Verified' : 'Pending'}
                tone={user?.isEmailVerified ? 'green' : 'amber'}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/60 p-3.5">
              <span className="text-slate-700">Phone Verification</span>
              <StatusBadge
                label={user?.isPhoneVerified ? 'Verified' : 'Unverified'}
                tone={user?.isPhoneVerified ? 'green' : 'slate'}
              />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
