import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  AuthUser,
  MemberFinancialSummary,
  PaginatedResponse,
  UserActivityItem,
} from '@/types/api.types';

export const usersApi = {
  getMe(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me');
  },

  updateMe(payload: {
    fullName?: string;
    phoneNumber?: string;
  }): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me', {
      method: 'PATCH',
      body: payload,
    });
  },

  changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    return apiRequest<void>('/users/me/password', {
      method: 'PATCH',
      body: payload,
    });
  },

  getMyActivity(params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<UserActivityItem>> {
    return apiPaginatedRequest<UserActivityItem>('/users/me/activity', {
      query: params,
    });
  },

  getMyFinancialSummary(): Promise<MemberFinancialSummary> {
    return apiRequest<MemberFinancialSummary>('/users/me/financial-summary');
  },
};
