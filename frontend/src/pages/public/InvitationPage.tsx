import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Leaf, ShieldCheck, Users, X } from 'lucide-react';
import { ApiError, membersApi } from '@/api';
import { ErrorBanner, LoadingState, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { InvitationInfo } from '@/types/api.types';
import { ROLE_LABELS } from '@/utils/permissions';

export function InvitationPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { isAuthenticated, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [invite, setInvite] = useState<InvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await membersApi.getInvitation(token);
        if (!cancelled) setInvite(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Invitation could not be loaded. It may be invalid or expired.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleAccept() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/invitations/${token}` } });
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      await membersApi.acceptInvitation(token);
      await refreshUser();
      showToast('You have joined the chama!', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to accept invitation.',
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleReject() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/invitations/${token}` } });
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      await membersApi.rejectInvitation(token);
      showToast('Invitation declined.', 'info');
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to reject invitation.',
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-linear-to-br from-[#f1f9f4] via-white to-emerald-50 px-4 py-12">
      <div className="mx-auto w-full max-w-lg">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-emerald-950">
            Chama Tracker
          </span>
        </Link>

        <div className="rounded-2xl border border-emerald-100 bg-white p-7 shadow-lg shadow-emerald-950/5">
          {loading ? (
            <LoadingState message="Checking invitation details..." />
          ) : error && !invite ? (
            <div className="space-y-4">
              <ErrorBanner message={error} />
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-xs text-slate-600">
                If you received an invitation token, sign in first and use the
                Accept / Reject actions directly:
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleAccept}
                    disabled={processing}
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Accept with Token
                  </button>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={processing}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Decline
                  </button>
                </div>
              </div>
            </div>
          ) : invite ? (
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Chama Membership Invitation
                  </p>
                  <h1 className="text-xl font-bold text-emerald-950">
                    {invite.groupName}
                  </h1>
                </div>
              </div>

              {error ? (
                <div className="mt-4">
                  <ErrorBanner message={error} />
                </div>
              ) : null}

              <div className="mt-5 space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Invited Email</span>
                  <strong className="text-emerald-950">
                    {invite.invitedEmail}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Assigned Role</span>
                  <StatusBadge
                    label={ROLE_LABELS[invite.assignedRole]}
                    tone="green"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Invited By</span>
                  <span className="font-medium text-slate-800">
                    {invite.invitedByName}
                  </span>
                </div>
              </div>

              {!isAuthenticated ? (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
                  Sign in or register with {invite.invitedEmail} to accept this
                  invitation.
                </p>
              ) : null}

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleAccept}
                  disabled={processing}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {isAuthenticated ? 'Accept Invitation' : 'Sign In to Accept'}
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={processing}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                >
                  <X className="h-4 w-4" />
                  Decline
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
