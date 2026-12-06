import { apiRequest } from '@/api/client';
import type {
  CreateGroupRequest,
  Group,
  GroupSettings,
} from '@/types/api.types';

export const groupsApi = {
  create(payload: CreateGroupRequest): Promise<Group> {
    return apiRequest<Group>('/groups', {
      method: 'POST',
      body: payload,
    });
  },

  getMyGroup(): Promise<Group> {
    return apiRequest<Group>('/groups/my-group');
  },

  getById(groupId: string): Promise<Group> {
    return apiRequest<Group>(`/groups/${groupId}`);
  },

  update(
    groupId: string,
    payload: Partial<CreateGroupRequest>,
  ): Promise<Group> {
    return apiRequest<Group>(`/groups/${groupId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  getSettings(groupId: string): Promise<GroupSettings> {
    return apiRequest<GroupSettings>(`/groups/${groupId}/settings`);
  },

  updateSettings(
    groupId: string,
    payload: Partial<GroupSettings>,
  ): Promise<GroupSettings> {
    return apiRequest<GroupSettings>(`/groups/${groupId}/settings`, {
      method: 'PATCH',
      body: payload,
    });
  },
};
