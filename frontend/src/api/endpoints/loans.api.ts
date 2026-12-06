import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  ApplyLoanRequest,
  ApproveLoanRequest,
  Loan,
  LoanRepayment,
  LoanScheduleItem,
  LoanStatus,
  PaginatedResponse,
  RejectLoanRequest,
} from '@/types/api.types';

export interface LoansSummary {
  totalLoansCount: number;
  pendingCount: number;
  activeCount: number;
  completedCount: number;
  totalDisbursed: string;
  totalOutstanding: string;
  currency: string;
}

export const loansApi = {
  apply(groupId: string, payload: ApplyLoanRequest): Promise<Loan> {
    return apiRequest<Loan>(`/groups/${groupId}/loans/apply`, {
      method: 'POST',
      body: payload,
    });
  },

  listGroup(
    groupId: string,
    params?: { page?: number; limit?: number; status?: LoanStatus },
  ): Promise<PaginatedResponse<Loan>> {
    return apiPaginatedRequest<Loan>(`/groups/${groupId}/loans`, {
      query: params,
    });
  },

  getMine(params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Loan>> {
    return apiPaginatedRequest<Loan>('/loans/my-loans', { query: params });
  },

  getById(id: string): Promise<Loan> {
    return apiRequest<Loan>(`/loans/${id}`);
  },

  approve(id: string, payload: ApproveLoanRequest): Promise<Loan> {
    return apiRequest<Loan>(`/loans/${id}/approve`, {
      method: 'PATCH',
      body: payload,
    });
  },

  reject(id: string, payload: RejectLoanRequest): Promise<Loan> {
    return apiRequest<Loan>(`/loans/${id}/reject`, {
      method: 'PATCH',
      body: payload,
    });
  },

  disburse(
    id: string,
    payload?: { disbursementDate?: string; reference?: string },
  ): Promise<Loan> {
    return apiRequest<Loan>(`/loans/${id}/disburse`, {
      method: 'POST',
      body: payload ?? {},
    });
  },

  getRepayments(id: string): Promise<LoanRepayment[]> {
    return apiRequest<LoanRepayment[]>(`/loans/${id}/repayments`);
  },

  getSchedule(id: string): Promise<LoanScheduleItem[]> {
    return apiRequest<LoanScheduleItem[]>(`/loans/${id}/schedule`);
  },

  getSummary(groupId: string): Promise<LoansSummary> {
    return apiRequest<LoansSummary>(`/groups/${groupId}/loans/summary`);
  },
};
