import { apiDownloadBlob, apiRequest } from '@/api/client';
import type {
  Contribution,
  FinancialReportSummary,
  GroupDashboardData,
  GroupMember,
  Loan,
  LoanRepayment,
} from '@/types/api.types';

export const reportsApi = {
  getDashboard(groupId: string): Promise<GroupDashboardData> {
    return apiRequest<GroupDashboardData>(`/groups/${groupId}/dashboard`);
  },

  getFinancialSummary(groupId: string): Promise<FinancialReportSummary> {
    return apiRequest<FinancialReportSummary>(
      `/groups/${groupId}/financial-summary`,
    );
  },

  getContributionsReport(
    groupId: string,
    params?: { from?: string; to?: string },
  ): Promise<{ total: string; currency: string; items: Contribution[] }> {
    return apiRequest(`/groups/${groupId}/reports/contributions`, {
      query: params,
    });
  },

  getLoansReport(
    groupId: string,
    params?: { from?: string; to?: string; status?: string },
  ): Promise<{ totalDisbursed: string; currency: string; items: Loan[] }> {
    return apiRequest(`/groups/${groupId}/reports/loans`, { query: params });
  },

  getRepaymentsReport(
    groupId: string,
    params?: { from?: string; to?: string },
  ): Promise<{
    totalRepaid: string;
    currency: string;
    items: LoanRepayment[];
  }> {
    return apiRequest(`/groups/${groupId}/reports/repayments`, {
      query: params,
    });
  },

  getMembersReport(groupId: string): Promise<{
    totalMembers: number;
    members: GroupMember[];
  }> {
    return apiRequest(`/groups/${groupId}/reports/members`);
  },

  exportReport(
    groupId: string,
    params: { type: 'contributions' | 'loans' | 'repayments' | 'members'; format?: 'csv' | 'json' },
  ): Promise<Blob> {
    return apiDownloadBlob(`/groups/${groupId}/reports/export`, params);
  },
};
