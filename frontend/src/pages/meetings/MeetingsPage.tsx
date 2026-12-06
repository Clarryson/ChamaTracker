import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Edit3,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { ApiError, meetingsApi } from '@/api';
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
import { DEMO_MEETINGS } from '@/data/demoData';
import type { Meeting, PaginationMeta } from '@/types/api.types';
import { formatDateTime } from '@/utils/date';
import { canManageMeetings } from '@/utils/permissions';

export function MeetingsPage() {
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const canManage = canManageMeetings(user?.role);

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadMeetings(page = 1) {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        setMeetings(DEMO_MEETINGS);
        setMeta({
          page: 1,
          limit: 10,
          total: DEMO_MEETINGS.length,
          totalPages: 1,
        });
        return;
      }
      const res = await meetingsApi.listGroup(groupId, { page, limit: 10 });
      setMeetings(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load meetings.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMeetings(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemoMode]);

  function openCreate() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setMeetingDate('');
    setLocation('');
    setModalOpen(true);
  }

  function openEdit(m: Meeting) {
    setEditing(m);
    setTitle(m.title);
    setDescription(m.description || '');
    setMeetingDate(m.meetingDate.slice(0, 16));
    setLocation(m.location || '');
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        meetingDate: new Date(meetingDate).toISOString(),
        location: location.trim() || undefined,
      };
      if (isDemoMode) {
        if (editing) {
          setMeetings((prev) =>
            prev.map((m) => (m.id === editing.id ? { ...m, ...payload } : m)),
          );
          showToast('Meeting updated (Demo Preview)', 'success');
        } else {
          const created: Meeting = {
            id: `mtg-${Date.now()}`,
            ...payload,
            status: 'SCHEDULED',
          };
          setMeetings((prev) => [created, ...prev]);
          showToast('Meeting scheduled (Demo Preview)', 'success');
        }
        setModalOpen(false);
        return;
      }

      if (editing) {
        await meetingsApi.update(editing.id, payload);
        showToast('Meeting details updated', 'success');
      } else {
        await meetingsApi.create(groupId, payload);
        showToast('Meeting scheduled', 'success');
      }
      setModalOpen(false);
      void loadMeetings(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to save meeting.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(m: Meeting) {
    if (!window.confirm(`Cancel meeting "${m.title}"?`)) return;
    try {
      if (isDemoMode) {
        setMeetings((prev) =>
          prev.map((item) =>
            item.id === m.id ? { ...item, status: 'CANCELLED' } : item,
          ),
        );
        showToast('Meeting cancelled (Demo Preview)', 'info');
        return;
      }
      await meetingsApi.cancel(m.id);
      showToast('Meeting cancelled', 'info');
      void loadMeetings(meta.page);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to cancel meeting.',
        'error',
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings"
        subtitle="Schedule chama meetings, mark member attendance, and preserve official minutes"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Schedule Meeting
            </button>
          ) : null
        }
      />

      {error ? (
        <ErrorBanner message={error} onRetry={() => loadMeetings(1)} />
      ) : null}

      {loading ? (
        <LoadingState message="Loading meetings..." />
      ) : meetings.length === 0 ? (
        <EmptyState
          title="No meetings scheduled"
          description="Upcoming and past chama meetings will appear here."
          icon={<CalendarDays className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {meetings.map((m) => (
            <Card key={m.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/meetings/${m.id}`}
                      className="text-lg font-bold text-emerald-950 hover:text-emerald-700 hover:underline"
                    >
                      {m.title}
                    </Link>
                    <StatusBadge
                      label={m.status}
                      tone={
                        m.status === 'COMPLETED'
                          ? 'teal'
                          : m.status === 'CANCELLED'
                            ? 'red'
                            : 'green'
                      }
                    />
                  </div>
                  {m.description ? (
                    <p className="mt-1.5 text-sm text-slate-600">
                      {m.description}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-emerald-600" />
                      {formatDateTime(m.meetingDate)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {m.location || 'Venue TBA'}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to={`/meetings/${m.id}`}
                    className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    {canManage ? 'Attendance & Minutes' : 'View Details'}
                  </Link>
                  {canManage && m.status !== 'CANCELLED' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="rounded-xl border border-emerald-200 p-2 text-emerald-800 hover:bg-emerald-50"
                        aria-label="Edit meeting"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(m)}
                        className="rounded-xl border border-red-200 p-2 text-red-600 hover:bg-red-50"
                        aria-label="Cancel meeting"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
          <Card>
            <Pagination meta={meta} onPageChange={(p) => loadMeetings(p)} />
          </Card>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Meeting' : 'Schedule New Meeting'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Meeting Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="December Monthly Chama Meeting"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Agenda / Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Embu Town Social Hall"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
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
              {submitting ? 'Saving...' : editing ? 'Update Meeting' : 'Create Meeting'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
