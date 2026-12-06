import { useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { ApiError, notificationsApi } from '@/api';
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
import { DEMO_NOTIFICATIONS } from '@/data/demoData';
import type { AppNotification } from '@/types/api.types';
import { formatDateTime } from '@/utils/date';

export function NotificationsPage() {
  const { isDemoMode, setUnreadNotifications } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterUnread, setFilterUnread] = useState(false);

  async function loadNotifications() {
    setLoading(true);
    setError(null);
    try {
      if (isDemoMode) {
        const list = filterUnread
          ? DEMO_NOTIFICATIONS.filter((n) => !n.isRead)
          : DEMO_NOTIFICATIONS;
        setItems(list);
        setUnreadNotifications(DEMO_NOTIFICATIONS.filter((n) => !n.isRead).length);
        return;
      }
      const res = await notificationsApi.list({
        page: 1,
        limit: 30,
        unreadOnly: filterUnread || undefined,
      });
      setItems(res.data);
      setUnreadNotifications(res.data.filter((n) => !n.isRead).length);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load notifications.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemoMode, filterUnread]);

  async function handleMarkRead(id: string) {
    try {
      if (isDemoMode) {
        setItems((prev) => {
          const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
          setUnreadNotifications(next.filter((n) => !n.isRead).length);
          return next;
        });
        return;
      }
      await notificationsApi.markAsRead(id);
      setItems((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
        setUnreadNotifications(next.filter((n) => !n.isRead).length);
        return next;
      });
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to mark as read',
        'error',
      );
    }
  }

  async function handleMarkAllRead() {
    try {
      if (!isDemoMode) {
        await notificationsApi.markAllAsRead();
      }
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to mark all read',
        'error',
      );
    }
  }

  async function handleDelete(id: string) {
    try {
      if (!isDemoMode) {
        await notificationsApi.delete(id);
      }
      setItems((prev) => {
        const next = prev.filter((n) => n.id !== id);
        setUnreadNotifications(next.filter((n) => !n.isRead).length);
        return next;
      });
      showToast('Notification deleted', 'info');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to delete notification',
        'error',
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Real-time alerts for contributions, loan decisions, meetings, and group notices"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterUnread((v) => !v)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                filterUnread
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              {filterUnread ? 'Showing Unread' : 'Unread Only'}
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadNotifications} /> : null}

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="All caught up"
          description="You have no notifications matching this filter."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <Card className="divide-y divide-emerald-100">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                n.isRead ? 'bg-white' : 'bg-emerald-50/60'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!n.isRead ? (
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  ) : null}
                  <p className="text-sm font-bold text-emerald-950">{n.title}</p>
                  <StatusBadge label={n.type} tone="teal" />
                </div>
                <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {formatDateTime(n.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!n.isRead ? (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Read
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
