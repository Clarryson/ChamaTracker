import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileText, MapPin, Save, Users } from 'lucide-react';
import { ApiError, meetingsApi, membersApi } from '@/api';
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
import {
  DEMO_ATTENDANCE,
  DEMO_MEETINGS,
  DEMO_MEMBERS,
} from '@/data/demoData';
import type {
  AttendanceStatus,
  Meeting,
  MeetingAttendanceItem,
} from '@/types/api.types';
import { formatDateTime } from '@/utils/date';
import { canManageMeetings } from '@/utils/permissions';

export function MeetingDetailPage() {
  const { meetingId = '' } = useParams<{ meetingId: string }>();
  const { user, group, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const groupId = user?.groupId || group?.id || '';
  const canManage = canManageMeetings(user?.role);

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [attendance, setAttendance] = useState<MeetingAttendanceItem[]>([]);
  const [minutes, setMinutes] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [savingMinutes, setSavingMinutes] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!meetingId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (isDemoMode) {
          const m =
            DEMO_MEETINGS.find((item) => item.id === meetingId) ??
            DEMO_MEETINGS[0];
          setMeeting(m);
          setMinutes(m.minutes || '');
          setAttendance(
            DEMO_MEMBERS.map((mem) => {
              const existing = DEMO_ATTENDANCE.find(
                (a) => a.memberId === mem.id,
              );
              return (
                existing ?? {
                  meetingId: m.id,
                  memberId: mem.id,
                  memberName: mem.user.fullName,
                  status: 'PRESENT',
                }
              );
            }),
          );
          return;
        }

        const [mtg, att] = await Promise.all([
          meetingsApi.getById(meetingId),
          meetingsApi.getAttendance(meetingId).catch(() => []),
        ]);
        if (cancelled) return;
        setMeeting(mtg);
        setMinutes(mtg.minutes || '');

        if (att.length > 0) {
          setAttendance(att);
        } else if (canManage && groupId) {
          const memRes = await membersApi
            .list(groupId, { page: 1, limit: 100 })
            .catch(() => null);
          if (memRes && !cancelled) {
            setAttendance(
              memRes.data.map((m) => ({
                meetingId,
                memberId: m.id,
                memberName: m.user.fullName,
                status: 'PRESENT',
              })),
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load meeting details.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [meetingId, groupId, canManage, isDemoMode]);

  function updateMemberAttendance(memberId: string, status: AttendanceStatus) {
    setAttendance((prev) =>
      prev.map((a) => (a.memberId === memberId ? { ...a, status } : a)),
    );
  }

  async function handleSaveAttendance() {
    if (!meeting) return;
    setSavingAttendance(true);
    try {
      if (!isDemoMode) {
        await meetingsApi.recordAttendance(
          meeting.id,
          attendance.map((a) => ({ memberId: a.memberId, status: a.status })),
        );
      }
      showToast('Attendance roll saved', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to save attendance.',
        'error',
      );
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleSaveMinutes(e: FormEvent) {
    e.preventDefault();
    if (!meeting) return;
    setSavingMinutes(true);
    try {
      if (!isDemoMode) {
        const updated = await meetingsApi.recordMinutes(meeting.id, minutes);
        setMeeting(updated);
      } else {
        setMeeting({ ...meeting, minutes });
      }
      showToast('Meeting minutes saved', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Unable to save minutes.',
        'error',
      );
    } finally {
      setSavingMinutes(false);
    }
  }

  if (loading) return <LoadingState message="Loading meeting details..." />;

  return (
    <div className="space-y-6">
      <Link
        to="/meetings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Meetings
      </Link>

      {error ? <ErrorBanner message={error} /> : null}

      {meeting ? (
        <>
          <PageHeader
            title={meeting.title}
            subtitle={meeting.description || undefined}
            actions={<StatusBadge label={meeting.status} tone="green" />}
          />

          <div className="flex flex-wrap gap-6 rounded-2xl border border-emerald-100 bg-white px-5 py-3.5 text-sm text-slate-600">
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-600" />
              {formatDateTime(meeting.meetingDate)}
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-600" />
              {meeting.location || 'Location TBA'}
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Attendance */}
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-base font-bold text-emerald-950">
                    Attendance Roll
                  </h2>
                </div>
                {canManage && attendance.length > 0 ? (
                  <button
                    type="button"
                    disabled={savingAttendance}
                    onClick={handleSaveAttendance}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingAttendance ? 'Saving...' : 'Save Roll'}
                  </button>
                ) : null}
              </div>

              {attendance.length === 0 ? (
                <EmptyState
                  title="No attendance recorded"
                  description="Attendance records for this meeting will appear here."
                />
              ) : (
                <div className="divide-y divide-emerald-100">
                  {attendance.map((item) => (
                    <div
                      key={item.memberId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <span className="text-sm font-medium text-emerald-950">
                        {item.memberName}
                      </span>
                      {canManage ? (
                        <div className="flex gap-1">
                          {(
                            ['PRESENT', 'ABSENT', 'EXCUSED'] as AttendanceStatus[]
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                updateMemberAttendance(item.memberId, st)
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                item.status === st
                                  ? st === 'PRESENT'
                                    ? 'bg-emerald-700 text-white'
                                    : st === 'EXCUSED'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-red-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <StatusBadge
                          label={item.status}
                          tone={
                            item.status === 'PRESENT'
                              ? 'green'
                              : item.status === 'EXCUSED'
                                ? 'amber'
                                : 'red'
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Minutes */}
            <Card className="p-5">
              <div className="mb-4 flex items-center gap-2">
                <FileText className="h-5 w-5 text-emerald-700" />
                <h2 className="text-base font-bold text-emerald-950">
                  Meeting Minutes
                </h2>
              </div>

              {canManage ? (
                <form onSubmit={handleSaveMinutes} className="space-y-3">
                  <textarea
                    rows={10}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    placeholder="Record key resolutions, attendance notes, and action items..."
                    className="w-full rounded-xl border border-emerald-200 p-3.5 text-sm leading-relaxed outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={savingMinutes}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingMinutes ? 'Saving...' : 'Save Minutes'}
                  </button>
                </form>
              ) : meeting.minutes ? (
                <pre className="whitespace-pre-wrap rounded-xl bg-emerald-50/50 p-4 font-sans text-sm leading-relaxed text-slate-700">
                  {meeting.minutes}
                </pre>
              ) : (
                <EmptyState
                  title="Minutes not yet published"
                  description="The Secretary will post official meeting minutes once approved."
                />
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
