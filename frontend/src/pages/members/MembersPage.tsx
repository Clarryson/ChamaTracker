import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ApiError, membersApi } from '@/api';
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
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type {
  GroupMember,
  GroupRole,
  MembershipStatus,
  PaginationMeta,
} from '@/types/api.types';
import { formatDate } from '@/utils/date';
import { canManageMembers, ROLE_LABELS } from '@/utils/permissions';

export function MembersPage() {
  const { user, group } = useAuth();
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

  // Remove confirmation dialog
  const [removeTarget, setRemoveTarget] = useState<GroupMember | null>(null);
  const [removing, setRemoving] = useState(false);

  async function loadMembers(page = 1, searchOverride?: string) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    const query = (searchOverride ?? search).trim();
    try {
      const res = await membersApi.list(groupId, {
        page,
        limit: 10,
        search: query || undefined,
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
  }, [groupId]);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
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

  async function handleConfirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await membersApi.remove(groupId, removeTarget.id);
      showToast(`${removeTarget.user.fullName} removed from group`, 'success');
      setRemoveTarget(null);
      void loadMembers(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to remove member',
        'error',
      );
    } finally {
      setRemoving(false);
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
              <UserPlus className="h-4 w-4" aria-hidden="true" />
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
            <label htmlFor="member-search" className="sr-only">
              Search members by name or email
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400"
            />
            <input
              id="member-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members by name or email..."
              className="w-full rounded-xl border border-emerald-200 py-2 pl-10 pr-9 text-sm outline-none focus:border-emerald-600"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  void loadMembers(1, '');
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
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
          description={
            search.trim()
              ? 'No members matched your search. Try another name or clear the filter.'
              : 'Invite members to join your chama and build your directory.'
          }
          icon={<Users className="h-6 w-6" />}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                <tr>
                  <th scope="col" className="px-4 py-3">Member</th>
                  <th scope="col" className="px-4 py-3">Phone</th>
                  <th scope="col" className="px-4 py-3">Role</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Joined</th>
                  {isChairperson ? (
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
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
                            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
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
                              onClick={() => setRemoveTarget(m)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              aria-label={`Remove ${m.user.fullName}`}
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
            <label
              htmlFor="invite-email"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Email Address *
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@example.com"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label
              htmlFor="invite-name"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Full Name (Optional)
            </label>
            <input
              id="invite-name"
              type="text"
              value={inviteFullName}
              onChange={(e) => setInviteFullName(e.target.value)}
              placeholder="Jane Wambui"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label
              htmlFor="invite-role"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Initial Role
            </label>
            <select
              id="invite-role"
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
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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
            <label
              htmlFor="assign-role-select"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Select Role
            </label>
            <select
              id="assign-role-select"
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
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        title="Remove Member"
        message={
          removeTarget
            ? `Remove ${removeTarget.user.fullName} from this chama? Their membership status will be updated and they will lose access to group records.`
            : ''
        }
        confirmLabel="Remove Member"
        loading={removing}
      />
    </div>
  );
}
