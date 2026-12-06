import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  Contribution,
  ContributionArrearsItem,
  ContributionSummary,
  PaginatedResponse,
  RecordContributionRequest,
} from '@/types/api.types';

export const contributionsApi = {
  record(
    groupId: string,
    payload: RecordContributionRequest,
  ): Promise<Contribution> {
    return apiRequest<Contribution>(`/groups/${groupId}/contributions`, {
      method: 'POST',
      body: payload,
    });
  },

  listGroup(
    groupId: string,
    params?: {
      page?: number;
      limit?: number;
      memberId?: string;
      contributionType?: string;
      from?: string;
      to?: string;
    },
  ): Promise<PaginatedResponse<Contribution>> {
    return apiPaginatedRequest<Contribution>(
      `/groups/${groupId}/contributions`,
      { query: params },
    );
  },

  getMine(params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Contribution>> {
    return apiPaginatedRequest<Contribution>('/contributions/my-contributions', {
      query: params,
    });
  },

  getById(id: string): Promise<Contribution> {
    return apiRequest<Contribution>(`/contributions/${id}`);
  },

  correct(
    id: string,
    payload: Partial<RecordContributionRequest> & { reason?: string },
  ): Promise<Contribution> {
    return apiRequest<Contribution>(`/contributions/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  getSummary(groupId: string): Promise<ContributionSummary> {
    return apiRequest<ContributionSummary>(
      `/groups/${groupId}/contributions/summary`,
    );
  },

  getArrears(
    groupId: string,
    params?: { page?: number; limit?: number },
  ): Promise<PaginatedResponse<ContributionArrearsItem>> {
    return apiPaginatedRequest<ContributionArrearsItem>(
      `/groups/${groupId}/contributions/arrears`,
      { query: params },
    );
  },
};
