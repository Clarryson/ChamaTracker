import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  AttendanceStatus,
  Meeting,
  MeetingAttendanceItem,
  PaginatedResponse,
} from '@/types/api.types';

export const meetingsApi = {
  create(
    groupId: string,
    payload: {
      title: string;
      description?: string;
      meetingDate: string;
      location?: string;
    },
  ): Promise<Meeting> {
    return apiRequest<Meeting>(`/groups/${groupId}/meetings`, {
      method: 'POST',
      body: payload,
    });
  },

  listGroup(
    groupId: string,
    params?: { page?: number; limit?: number; status?: string },
  ): Promise<PaginatedResponse<Meeting>> {
    return apiPaginatedRequest<Meeting>(`/groups/${groupId}/meetings`, {
      query: params,
    });
  },

  getById(id: string): Promise<Meeting> {
    return apiRequest<Meeting>(`/meetings/${id}`);
  },

  update(
    id: string,
    payload: {
      title?: string;
      description?: string;
      meetingDate?: string;
      location?: string;
    },
  ): Promise<Meeting> {
    return apiRequest<Meeting>(`/meetings/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  cancel(id: string): Promise<void> {
    return apiRequest<void>(`/meetings/${id}`, {
      method: 'DELETE',
    });
  },

  recordAttendance(
    id: string,
    records: Array<{ memberId: string; status: AttendanceStatus }>,
  ): Promise<MeetingAttendanceItem[]> {
    return apiRequest<MeetingAttendanceItem[]>(`/meetings/${id}/attendance`, {
      method: 'POST',
      body: { records },
    });
  },

  getAttendance(id: string): Promise<MeetingAttendanceItem[]> {
    return apiRequest<MeetingAttendanceItem[]>(`/meetings/${id}/attendance`);
  },

  recordMinutes(id: string, minutes: string): Promise<Meeting> {
    return apiRequest<Meeting>(`/meetings/${id}/minutes`, {
      method: 'POST',
      body: { minutes },
    });
  },
};
