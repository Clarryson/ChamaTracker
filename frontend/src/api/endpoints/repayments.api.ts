import { apiPaginatedRequest, apiRequest } from '@/api/client';
import type {
  LoanBalance,
  LoanRepayment,
  LoanStatement,
  PaginatedResponse,
  RecordRepaymentRequest,
} from '@/types/api.types';

export const repaymentsApi = {
  record(
    loanId: string,
    payload: RecordRepaymentRequest,
  ): Promise<LoanRepayment> {
    return apiRequest<LoanRepayment>(`/loans/${loanId}/repayments`, {
      method: 'POST',
      body: payload,
    });
  },

  listForLoan(
    loanId: string,
    params?: { page?: number; limit?: number },
  ): Promise<PaginatedResponse<LoanRepayment>> {
    return apiPaginatedRequest<LoanRepayment>(`/loans/${loanId}/repayments`, {
      query: params,
    });
  },

  getBalance(loanId: string): Promise<LoanBalance> {
    return apiRequest<LoanBalance>(`/loans/${loanId}/balance`);
  },

  getStatement(loanId: string): Promise<LoanStatement> {
    return apiRequest<LoanStatement>(`/loans/${loanId}/statement`);
  },
};
