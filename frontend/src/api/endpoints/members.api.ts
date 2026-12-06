import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  GroupMember,
  GroupRole,
  InvitationInfo,
  MembershipStatus,
  PaginatedResponse,
} from '@/types/api.types';

export const membersApi = {
  invite(
    groupId: string,
    payload: { email: string; role?: GroupRole; fullName?: string },
  ): Promise<{ token?: string; message?: string }> {
    return apiRequest<{ token?: string; message?: string }>(
      `/groups/${groupId}/invitations`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  list(
    groupId: string,
    params?: { page?: number; limit?: number; status?: MembershipStatus; search?: string },
  ): Promise<PaginatedResponse<GroupMember>> {
    return apiPaginatedRequest<GroupMember>(`/groups/${groupId}/members`, {
      query: params,
    });
  },

  getById(groupId: string, memberId: string): Promise<GroupMember> {
    return apiRequest<GroupMember>(`/groups/${groupId}/members/${memberId}`);
  },

  assignRole(
    groupId: string,
    memberId: string,
    role: GroupRole,
  ): Promise<GroupMember> {
    return apiRequest<GroupMember>(
      `/groups/${groupId}/members/${memberId}/role`,
      {
        method: 'PATCH',
        body: { role },
      },
    );
  },

  updateStatus(
    groupId: string,
    memberId: string,
    status: MembershipStatus,
  ): Promise<GroupMember> {
    return apiRequest<GroupMember>(
      `/groups/${groupId}/members/${memberId}/status`,
      {
        method: 'PATCH',
        body: { status },
      },
    );
  },

  remove(groupId: string, memberId: string): Promise<void> {
    return apiRequest<void>(`/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    });
  },

  getInvitation(token: string): Promise<InvitationInfo> {
    return apiRequest<InvitationInfo>(`/invitations/${token}`, {
      skipAuth: true,
    });
  },

  acceptInvitation(token: string): Promise<{ groupId?: string; message?: string }> {
    return apiRequest<{ groupId?: string; message?: string }>(
      `/invitations/${token}/accept`,
      { method: 'POST' },
    );
  },

  rejectInvitation(token: string): Promise<{ message?: string }> {
    return apiRequest<{ message?: string }>(`/invitations/${token}/reject`, {
      method: 'POST',
    });
  },
};
