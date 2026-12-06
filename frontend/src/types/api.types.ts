export type GroupRole = 'CHAIRPERSON' | 'TREASURER' | 'SECRETARY' | 'MEMBER';

export type UserStatus =
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export type MembershipStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'EXITED'
  | 'REMOVED';

export type ContributionFrequency = 'WEEKLY' | 'MONTHLY';
export type ContributionType = 'MONTHLY' | 'WEEKLY' | 'REGISTRATION' | 'PENALTY' | 'SPECIAL';
export type PaymentMethod = 'CASH' | 'MPESA' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER';
export type ContributionStatus = 'RECORDED' | 'CORRECTED' | 'REVERSED';

export type LoanStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'DEFAULTED'
  | 'CANCELLED';

export type RepaymentStatus = 'RECORDED' | 'CORRECTED' | 'REVERSED';
export type MeetingStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED';
export type NotificationType = 'CONTRIBUTION' | 'LOAN' | 'REPAYMENT' | 'MEETING' | 'ANNOUNCEMENT' | 'SYSTEM';

export interface ApiSuccessResponse<T> {
  success: true;
  message?: string;
  data: T;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  message?: string;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorPayload {
  success: false;
  message: string | string[];
  statusCode: number;
  error?: string;
  errors?: Record<string, string[]>;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  role: GroupRole | null;
  groupId: string | null;
  status?: UserStatus;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber?: string;
  password: string;
}

export interface LoginResponseData {
  accessToken: string;
  user: AuthUser;
}

export interface Group {
  id: string;
  name: string;
  code?: string;
  description: string | null;
  registrationNumber?: string | null;
  location?: string | null;
  currency: string;
  contributionAmount: string;
  contributionFrequency: ContributionFrequency;
  createdById?: string;
  status?: string;
  totalMembers?: number;
  createdAt: string;
}

export interface GroupSettings {
  contributionAmount: string;
  contributionFrequency: ContributionFrequency;
  defaultInterestRate: string;
  maxLoanMultiplier: string;
  maxRepaymentPeriodMonths: number;
  allowAdvanceRepayment: boolean;
  lateContributionPenalty: string;
  minMembersForLoanApproval?: number;
}

export interface CreateGroupRequest {
  name: string;
  description?: string;
  registrationNumber?: string;
  location?: string;
  currency?: string;
  contributionAmount: string;
  contributionFrequency: ContributionFrequency;
}

export interface GroupMember {
  id: string; // membership-uuid
  user: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber?: string | null;
  };
  role: GroupRole;
  status: MembershipStatus;
  joinedAt: string;
  totalContributed?: string;
  outstandingLoans?: string;
}

export interface InvitationInfo {
  token: string;
  groupName: string;
  groupLocation?: string | null;
  invitedEmail: string;
  assignedRole: GroupRole;
  invitedByName: string;
  expiresAt?: string;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
}

export interface Contribution {
  id: string;
  groupId?: string;
  member: {
    id: string;
    fullName: string;
  };
  amount: string;
  currency: string;
  contributionDate: string;
  contributionType: ContributionType;
  paymentMethod: PaymentMethod;
  reference?: string | null;
  recordedBy?: {
    id: string;
    fullName: string;
  };
  status: ContributionStatus;
  notes?: string | null;
  createdAt?: string;
}

export interface RecordContributionRequest {
  memberId: string;
  amount: string;
  contributionDate: string;
  contributionType: ContributionType;
  paymentMethod: PaymentMethod;
  reference?: string;
}

export interface ContributionArrearsItem {
  memberId: string;
  fullName: string;
  email: string;
  expectedAmount: string;
  paidAmount: string;
  arrearsAmount: string;
  periodsMissed: number;
  lastContributionDate?: string | null;
}

export interface ContributionSummary {
  totalCollected: string;
  collectedThisMonth: string;
  expectedTotal: string;
  totalArrears: string;
  contributingMembersCount: number;
  currency: string;
}

export interface Loan {
  id: string;
  groupId?: string;
  member: {
    id: string;
    fullName: string;
    userId?: string;
  };
  amount: string;
  interestRate: string;
  repaymentPeriod: number;
  purpose: string;
  status: LoanStatus;
  approvedBy?: { id: string; fullName: string } | null;
  approvedAt?: string | null;
  disbursedAt?: string | null;
  rejectionReason?: string | null;
  totalPayable?: string;
  totalRepaid?: string;
  outstandingBalance?: string;
  currency?: string;
  createdAt: string;
}

export interface ApplyLoanRequest {
  amount: string;
  purpose: string;
  repaymentPeriod: number;
}

export interface ApproveLoanRequest {
  interestRate: string;
  repaymentPeriod: number;
  comments?: string;
}

export interface RejectLoanRequest {
  reason: string;
}

export interface LoanRepayment {
  id: string;
  loanId: string;
  memberName?: string;
  amount: string;
  principalAllocated?: string;
  interestAllocated?: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  reference?: string | null;
  recordedBy?: { id: string; fullName: string };
  status: RepaymentStatus;
  createdAt?: string;
}

export interface RecordRepaymentRequest {
  amount: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  reference?: string;
}

export interface LoanScheduleItem {
  installmentNumber: number;
  dueDate: string;
  principalDue: string;
  interestDue: string;
  totalDue: string;
  paidAmount: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
}

export interface LoanBalance {
  loanId: string;
  principalAmount: string;
  interestAmount: string;
  totalPayable: string;
  totalRepaid: string;
  outstandingBalance: string;
  currency: string;
}

export interface LoanStatement {
  loan: Loan;
  balance: LoanBalance;
  repayments: LoanRepayment[];
  schedule: LoanScheduleItem[];
}

export interface Meeting {
  id: string;
  groupId?: string;
  title: string;
  description?: string | null;
  meetingDate: string;
  location?: string | null;
  status: MeetingStatus;
  minutes?: string | null;
  attendanceSummary?: {
    present: number;
    absent: number;
    excused: number;
  };
  createdBy?: { id: string; fullName: string };
  createdAt?: string;
}

export interface MeetingAttendanceItem {
  id?: string;
  meetingId: string;
  memberId: string;
  memberName: string;
  status: AttendanceStatus;
  recordedAt?: string;
}

export interface Announcement {
  id: string;
  groupId?: string;
  title: string;
  content: string;
  pinned?: boolean;
  createdBy: {
    id: string;
    fullName: string;
    role?: GroupRole;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface AppNotification {
  id: string;
  userId?: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
}

export interface GroupDashboardData {
  group: {
    name: string;
    currency: string;
    totalMembers: number;
  };
  financialSummary: {
    totalContributions: string;
    contributionsThisMonth?: string;
    expectedContributions?: string;
    contributionArrears?: string;
    totalLoansDisbursed: string;
    totalRepayments: string;
    outstandingLoans: string;
    cashBalance: string;
  };
  pendingLoanApplications: number;
  recentContributions: Contribution[];
  recentLoanApplications: Loan[];
  upcomingMeetings: Meeting[];
  recentAnnouncements?: Announcement[];
  attendanceRate?: number;
}

export interface MemberFinancialSummary {
  contributions: {
    totalContributed: string;
    expectedContributions: string;
    arrears: string;
  };
  loans: {
    activeLoans: number;
    totalBorrowed: string;
    totalRepaid: string;
    outstandingBalance: string;
  };
  upcomingMeetings: Meeting[];
  recentActivities: UserActivityItem[];
}

export interface UserActivityItem {
  id: string;
  action: string;
  description: string;
  category: 'CONTRIBUTION' | 'LOAN' | 'REPAYMENT' | 'MEETING' | 'ACCOUNT' | 'GROUP';
  amount?: string;
  createdAt: string;
}

export interface FinancialReportSummary {
  periodStart?: string;
  periodEnd?: string;
  currency: string;
  totalContributions: string;
  totalLoansDisbursed: string;
  totalRepaymentsReceived: string;
  totalInterestEarned: string;
  outstandingLoanPortfolio: string;
  cashBalance: string;
  arrearsTotal: string;
  monthlyBreakdown?: Array<{
    month: string;
    contributions: string;
    disbursements: string;
    repayments: string;
  }>;
}
