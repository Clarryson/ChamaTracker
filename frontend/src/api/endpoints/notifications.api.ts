import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type { AppNotification, PaginatedResponse } from '@/types/api.types';

export const notificationsApi = {
  list(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<PaginatedResponse<AppNotification>> {
    return apiPaginatedRequest<AppNotification>('/notifications', {
      query: params,
    });
  },

  getUnreadCount(): Promise<{ unreadCount: number }> {
    return apiRequest<{ unreadCount: number }>('/notifications/unread-count');
  },

  markAsRead(id: string): Promise<AppNotification> {
    return apiRequest<AppNotification>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },

  markAllAsRead(): Promise<void> {
    return apiRequest<void>('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  delete(id: string): Promise<void> {
    return apiRequest<void>(`/notifications/${id}`, {
      method: 'DELETE',
    });
  },
};
