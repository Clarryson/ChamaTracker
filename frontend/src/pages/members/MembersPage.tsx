import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApiError, membersApi } from '@/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { DEMO_MEMBERS } from '@/data/demoData';
import type {
  GroupMember,
  GroupRole,
  MembershipStatus,
  PaginationMeta,
} from '@/types/api.types';
import { formatDate } from '@/utils/date';
import { canManageMembers, ROLE_LABELS } from '@/utils/permissions';

export function MembersPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const isChairperson = canManageMembers(user?.role);

  const [members, setMembers] = useState<GroupMember[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteFullName, setInviteFullName] = useState('');
  const [inviteRole, setInviteRole] = useState<GroupRole>('MEMBER');
  const [submitting, setSubmitting] = useState(false);

  // Role modal
  const [roleTarget, setRoleTarget] = useState<GroupMember | null>(null);
  const [nextRole, setNextRole] = useState<GroupRole>('MEMBER');

  async function loadMembers(page = 1) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        const filtered = DEMO_MEMBERS.filter(
          (m) =>
            !search.trim() ||
            m.user.fullName.toLowerCase().includes(search.toLowerCase()) ||
            m.user.email.toLowerCase().includes(search.toLowerCase()),
        );
        setMembers(filtered);
        setMeta({
          page: 1,
          limit: 10,
          total: filtered.length,
          totalPages: 1,
        });
        return;
      }
      const res = await membersApi.list(groupId, {
        page,
        limit: 10,
        search: search.trim() || undefined,
      });
      setMembers(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load group members.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMembers(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemoMode]);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isDemoMode) {
        showToast(`Invitation sent to ${inviteEmail} (Demo Preview)`, 'success');
        setInviteOpen(false);
        setInviteEmail('');
        setInviteFullName('');
        return;
      }
      await membersApi.invite(groupId, {
        email: inviteEmail.trim().toLowerCase(),
        fullName: inviteFullName.trim() || undefined,
        role: inviteRole,
      });
      showToast(`Invitation sent to ${inviteEmail}`, 'success');
      setInviteOpen(false);
      setInviteEmail('');
      setInviteFullName('');
      void loadMembers(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to invite member',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssignRole(e: FormEvent) {
    e.preventDefault();
    if (!roleTarget) return;
    setSubmitting(true);
    try {
      if (isDemoMode) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === roleTarget.id ? { ...m, role: nextRole } : m,
          ),
        );
        showToast(
          `Updated ${roleTarget.user.fullName} to ${ROLE_LABELS[nextRole]} (Demo)`,
          'success',
        );
        setRoleTarget(null);
        return;
      }
      await membersApi.assignRole(groupId, roleTarget.id, nextRole);
      showToast('Member role updated', 'success');
      setRoleTarget(null);
      void loadMembers(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to assign role',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(member: GroupMember) {
    const targetStatus: MembershipStatus =
      member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      if (isDemoMode) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === member.id ? { ...m, status: targetStatus } : m,
          ),
        );
        showToast(
          `${member.user.fullName} marked ${targetStatus} (Demo)`,
          'info',
        );
        return;
      }
      await membersApi.updateStatus(groupId, member.id, targetStatus);
      showToast(`Membership status updated to ${targetStatus}`, 'success');
      void loadMembers(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to update status',
        'error',
      );
    }
  }

  async function handleRemove(member: GroupMember) {
    if (
      !window.confirm(
        `Remove ${member.user.fullName} from this chama? This action updates membership records.`,
      )
    ) {
      return;
    }
    try {
      if (isDemoMode) {
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
        showToast(`${member.user.fullName} removed (Demo)`, 'info');
        return;
      }
      await membersApi.remove(groupId, member.id);
      showToast('Member removed from group', 'success');
      void loadMembers(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to remove member',
        'error',
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Group Members"
        subtitle="View directory, manage group roles, and send member invitations"
        actions={
          isChairperson ? (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <UserPlus className="h-4 w-4" />
              Invite Member
            </button>
          ) : null
        }
      />

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadMembers(1);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members by name or email..."
              className="w-full rounded-xl border border-emerald-200 py-2 pl-10 pr-3.5 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Search
          </button>
        </form>
      </Card>

      {error ? <ErrorBanner message={error} onRetry={() => loadMembers(1)} /> : null}

      {loading ? (
        <LoadingState message="Loading group members..." />
      ) : members.length === 0 ? (
        <EmptyState
          title="No members found"
          description="Invite members to join your chama and build your directory."
          icon={<Users className="h-6 w-6" />}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  {isChairperson ? (
                    <th className="px-4 py-3 text-right">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/members/${m.id}`}
                        className="font-semibold text-emerald-950 hover:text-emerald-700 hover:underline"
                      >
                        {m.user.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{m.user.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {m.user.phoneNumber || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={ROLE_LABELS[m.role]}
                        tone={m.role === 'MEMBER' ? 'slate' : 'green'}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={m.status}
                        tone={
                          m.status === 'ACTIVE'
                            ? 'green'
                            : m.status === 'PENDING'
                              ? 'amber'
                              : 'red'
                        }
                      />
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatDate(m.joinedAt)}
                    </td>
                    {isChairperson ? (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRoleTarget(m);
                              setNextRole(m.role);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            <Shield className="h-3.5 w-3.5" />
                            Role
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(m)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {m.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                          {m.user.id !== user?.id ? (
                            <button
                              type="button"
                              onClick={() => handleRemove(m)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              aria-label="Remove member"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPageChange={(p) => loadMembers(p)} />
        </Card>
      )}

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite New Member"
        subtitle="Send a membership invitation to join your chama"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@example.com"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Full Name (Optional)
            </label>
            <input
              type="text"
              value={inviteFullName}
              onChange={(e) => setInviteFullName(e.target.value)}
              placeholder="Jane Wambui"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Initial Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as GroupRole)}
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="MEMBER">Member</option>
              <option value="TREASURER">Treasurer</option>
              <option value="SECRETARY">Secretary</option>
              <option value="CHAIRPERSON">Chairperson</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Role Modal */}
      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title="Assign Group Role"
        subtitle={roleTarget ? `Update role for ${roleTarget.user.fullName}` : ''}
      >
        <form onSubmit={handleAssignRole} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Select Role
            </label>
            <select
              value={nextRole}
              onChange={(e) => setNextRole(e.target.value as GroupRole)}
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="MEMBER">Member</option>
              <option value="SECRETARY">Secretary</option>
              <option value="TREASURER">Treasurer</option>
              <option value="CHAIRPERSON">Chairperson</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoleTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Update Role'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
