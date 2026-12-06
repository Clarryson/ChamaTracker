import { useEffect, useState, type FormEvent } from 'react';
import { Edit3, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { ApiError, announcementsApi } from '@/api';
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
import { DEMO_ANNOUNCEMENTS } from '@/data/demoData';
import type { Announcement, PaginationMeta } from '@/types/api.types';
import { formatDateTime } from '@/utils/date';
import { canManageAnnouncements, ROLE_LABELS } from '@/utils/permissions';

export function AnnouncementsPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const canManage = canManageAnnouncements(user?.role);

  const [items, setItems] = useState<Announcement[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadAnnouncements(page = 1) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        setItems(DEMO_ANNOUNCEMENTS);
        setMeta({
          page: 1,
          limit: 10,
          total: DEMO_ANNOUNCEMENTS.length,
          totalPages: 1,
        });
        return;
      }
      const res = await announcementsApi.listGroup(groupId, {
        page,
        limit: 10,
      });
      setItems(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load group announcements.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnnouncements(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemoMode]);

  function openCreate() {
    setEditing(null);
    setTitle('');
    setContent('');
    setPinned(false);
    setModalOpen(true);
  }

  function openEdit(a: Announcement) {
    setEditing(a);
    setTitle(a.title);
    setContent(a.content);
    setPinned(Boolean(a.pinned));
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        pinned,
      };
      if (isDemoMode) {
        if (editing) {
          setItems((prev) =>
            prev.map((a) => (a.id === editing.id ? { ...a, ...payload } : a)),
          );
          showToast('Announcement updated (Demo Preview)', 'success');
        } else {
          const created: Announcement = {
            id: `ann-${Date.now()}`,
            ...payload,
            createdBy: {
              id: user?.id || 'demo',
              fullName: user?.fullName || 'Official',
              role: user?.role || 'SECRETARY',
            },
            createdAt: new Date().toISOString(),
          };
          setItems((prev) => [created, ...prev]);
          showToast('Announcement published (Demo Preview)', 'success');
        }
        setModalOpen(false);
        return;
      }

      if (editing) {
        await announcementsApi.update(editing.id, payload);
        showToast('Announcement updated', 'success');
      } else {
        await announcementsApi.create(groupId, payload);
        showToast('Announcement published to members', 'success');
      }
      setModalOpen(false);
      void loadAnnouncements(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Unable to save announcement.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(a: Announcement) {
    if (!window.confirm(`Delete announcement "${a.title}"?`)) return;
    try {
      if (isDemoMode) {
        setItems((prev) => prev.filter((item) => item.id !== a.id));
        showToast('Announcement deleted (Demo Preview)', 'info');
        return;
      }
      await announcementsApi.delete(a.id);
      showToast('Announcement deleted', 'info');
      void loadAnnouncements(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : 'Unable to delete announcement.',
        'error',
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Group Announcements"
        subtitle="Official notices and updates from the Chama Secretary and Chairperson"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Post Announcement
            </button>
          ) : null
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={() => loadAnnouncements(1)} />
      ) : null}

      {loading ? (
        <LoadingState message="Loading announcements..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements yet"
          description="Group announcements published by the Secretary or Chairperson will appear here."
          icon={<Megaphone className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.pinned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    ) : null}
                    <h2 className="text-lg font-bold text-emerald-950">
                      {a.title}
                    </h2>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {a.content}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Posted by {a.createdBy.fullName}</span>
                    {a.createdBy.role ? (
                      <StatusBadge
                        label={ROLE_LABELS[a.createdBy.role]}
                        tone="green"
                      />
                    ) : null}
                    <span>• {formatDateTime(a.createdAt)}</span>
                  </div>
                </div>

                {canManage ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(a)}
                      className="rounded-xl border border-emerald-200 p-2 text-emerald-800 hover:bg-emerald-50"
                      aria-label="Edit announcement"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(a)}
                      className="rounded-xl border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
          <Card>
            <Pagination
              meta={meta}
              onPageChange={(p) => loadAnnouncements(p)}
            />
          </Card>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Publish Announcement'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Headline *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="December Contributions Deadline"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Message Content *
            </label>
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the announcement details for all group members..."
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            Pin announcement to top
          </label>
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
              {submitting
                ? 'Saving...'
                : editing
                  ? 'Save Changes'
                  : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
