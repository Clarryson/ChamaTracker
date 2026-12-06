import { apiRequest, apiRequestRaw } from '@/api/client';
import type {
  ApiSuccessResponse,
  AuthUser,
  LoginRequest,
  LoginResponseData,
  RegisterRequest,
} from '@/types/api.types';

export const authApi = {
  register(payload: RegisterRequest): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipRefresh: true,
    });
  },

  login(payload: LoginRequest): Promise<LoginResponseData> {
    return apiRequest<LoginResponseData>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipRefresh: true,
    });
  },

  async refresh(): Promise<{ accessToken: string }> {
    const res = await apiRequestRaw<ApiSuccessResponse<{ accessToken: string }>>(
      '/auth/refresh',
      {
        method: 'POST',
        skipAuth: true,
        skipRefresh: true,
      },
    );
    return res.data;
  },

  logout(): Promise<void> {
    return apiRequest<void>('/auth/logout', {
      method: 'POST',
      skipRefresh: true,
    });
  },

  me(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/me');
  },

  forgotPassword(email: string): Promise<{ message?: string }> {
    return apiRequest<{ message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
      skipRefresh: true,
    });
  },

  resetPassword(payload: {
    token: string;
    newPassword: string;
  }): Promise<{ message?: string }> {
    return apiRequest<{ message?: string }>('/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipRefresh: true,
    });
  },
};
