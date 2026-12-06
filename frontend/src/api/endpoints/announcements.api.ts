import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type { Announcement, PaginatedResponse } from '@/types/api.types';

export const announcementsApi = {
  create(
    groupId: string,
    payload: { title: string; content: string; pinned?: boolean },
  ): Promise<Announcement> {
    return apiRequest<Announcement>(`/groups/${groupId}/announcements`, {
      method: 'POST',
      body: payload,
    });
  },

  listGroup(
    groupId: string,
    params?: { page?: number; limit?: number },
  ): Promise<PaginatedResponse<Announcement>> {
    return apiPaginatedRequest<Announcement>(
      `/groups/${groupId}/announcements`,
      { query: params },
    );
  },

  getById(id: string): Promise<Announcement> {
    return apiRequest<Announcement>(`/announcements/${id}`);
  },

  update(
    id: string,
    payload: { title?: string; content?: string; pinned?: boolean },
  ): Promise<Announcement> {
    return apiRequest<Announcement>(`/announcements/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/announcements/${id}`, {
      method: 'DELETE',
    });
  },
};
