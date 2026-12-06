import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { roundMoney, toMoneyString } from '../../common/index.js';
import {
  AttendanceStatus,
  ContributionStatus,
  GroupRoleCode,
  LoanStatus,
  MeetingStatus,
  MembershipStatus,
  RepaymentStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { computeLoanTotals } from '../loans/loans.service.js';
import {
  GroupAccessService,
  resolvePrimaryRole,
} from '../roles/group-access.service.js';

type CsvCell = string | number | boolean | null | undefined;

function escapeCsvCell(value: CsvCell): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\n');
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  private async computeCoreFinancials(groupId: string) {
    const [group, members, contributions, loans] = await Promise.all([
      this.prisma.group.findUnique({ where: { id: groupId } }),
      this.prisma.groupMembership.findMany({
        where: { groupId, status: MembershipStatus.ACTIVE },
        select: { id: true, joinedAt: true },
      }),
      this.prisma.contribution.findMany({
        where: {
          groupId,
          status: { not: ContributionStatus.REVERSED },
        },
        select: {
          id: true,
          memberId: true,
          amount: true,
          contributionDate: true,
        },
      }),
      this.prisma.loan.findMany({
        where: { groupId },
        include: {
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: {
              amount: true,
              interestAllocated: true,
              paymentDate: true,
            },
          },
        },
      }),
    ]);

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const perPeriod = Number(group.contributionAmount);

    let totalContributions = 0;
    let contributionsThisMonth = 0;
    const paidByMember = new Map<string, number>();

    for (const c of contributions) {
      const amt = Number(c.amount);
      totalContributions = roundMoney(totalContributions + amt);
      if (c.contributionDate >= startOfMonth) {
        contributionsThisMonth = roundMoney(contributionsThisMonth + amt);
      }
      paidByMember.set(
        c.memberId,
        roundMoney((paidByMember.get(c.memberId) ?? 0) + amt),
      );
    }

    let expectedContributions = 0;
    let contributionArrears = 0;
    for (const m of members) {
      const elapsedDays = Math.max(
        0,
        (now.getTime() - m.joinedAt.getTime()) / (1000 * 60 * 60 * 24),
      );
      const periods =
        group.contributionFrequency === 'WEEKLY'
          ? Math.max(1, Math.floor(elapsedDays / 7) + 1)
          : Math.max(
              1,
              (now.getFullYear() - m.joinedAt.getFullYear()) * 12 +
                (now.getMonth() - m.joinedAt.getMonth()) +
                1,
            );
      const expected = roundMoney(periods * perPeriod);
      const paid = paidByMember.get(m.id) ?? 0;
      expectedContributions = roundMoney(expectedContributions + expected);
      contributionArrears = roundMoney(
        contributionArrears + Math.max(0, expected - paid),
      );
    }

    let totalLoansDisbursed = 0;
    let totalRepayments = 0;
    let totalInterestEarned = 0;
    let outstandingLoans = 0;
    let pendingLoanApplications = 0;

    for (const loan of loans) {
      if (loan.status === LoanStatus.PENDING) {
        pendingLoanApplications += 1;
      }
      if (
        loan.status === LoanStatus.ACTIVE ||
        loan.status === LoanStatus.COMPLETED ||
        loan.status === LoanStatus.DEFAULTED
      ) {
        totalLoansDisbursed = roundMoney(
          totalLoansDisbursed + Number(loan.amount),
        );
      }
      for (const r of loan.repayments) {
        totalRepayments = roundMoney(totalRepayments + Number(r.amount));
        totalInterestEarned = roundMoney(
          totalInterestEarned + Number(r.interestAllocated),
        );
      }
      if (
        loan.status === LoanStatus.ACTIVE ||
        loan.status === LoanStatus.DEFAULTED
      ) {
        const totals = computeLoanTotals(loan);
        outstandingLoans = roundMoney(
          outstandingLoans + totals.outstandingBalance,
        );
      }
    }

    const cashBalance = roundMoney(
      totalContributions + totalRepayments - totalLoansDisbursed,
    );

    return {
      group,
      totalMembers: members.length,
      contributions,
      loans,
      totalContributions,
      contributionsThisMonth,
      expectedContributions,
      contributionArrears,
      totalLoansDisbursed,
      totalRepayments,
      totalInterestEarned,
      outstandingLoans,
      cashBalance,
      pendingLoanApplications,
    };
  }

  async getDashboard(actorUserId: string, groupId: string) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
      'SECRETARY',
    ]);

    const core = await this.computeCoreFinancials(groupId);

    const [
      recentContributions,
      recentLoanApplications,
      upcomingMeetings,
      recentAnnouncements,
      allAttendances,
    ] = await Promise.all([
      this.prisma.contribution.findMany({
        where: { groupId },
        include: {
          member: { include: { user: { select: { fullName: true } } } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ contributionDate: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
      this.prisma.loan.findMany({
        where: { groupId },
        include: {
          member: { include: { user: { select: { fullName: true } } } },
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.meeting.findMany({
        where: {
          groupId,
          status: MeetingStatus.SCHEDULED,
          meetingDate: { gte: new Date() },
        },
        include: { attendances: { select: { status: true } } },
        orderBy: { meetingDate: 'asc' },
        take: 5,
      }),
      this.prisma.announcement.findMany({
        where: { groupId },
        include: { createdBy: { select: { id: true, fullName: true } } },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
      this.prisma.attendance.findMany({
        where: { meeting: { groupId } },
        select: { status: true },
      }),
    ]);

    const attendanceRate =
      allAttendances.length > 0
        ? Math.round(
            (allAttendances.filter((a) => a.status === AttendanceStatus.PRESENT)
              .length /
              allAttendances.length) *
              100,
          )
        : 0;

    return {
      group: {
        name: core.group.name,
        currency: core.group.currency,
        totalMembers: core.totalMembers,
      },
      financialSummary: {
        totalContributions: toMoneyString(core.totalContributions),
        contributionsThisMonth: toMoneyString(core.contributionsThisMonth),
        expectedContributions: toMoneyString(core.expectedContributions),
        contributionArrears: toMoneyString(core.contributionArrears),
        totalLoansDisbursed: toMoneyString(core.totalLoansDisbursed),
        totalRepayments: toMoneyString(core.totalRepayments),
        outstandingLoans: toMoneyString(core.outstandingLoans),
        cashBalance: toMoneyString(core.cashBalance),
      },
      pendingLoanApplications: core.pendingLoanApplications,
      recentContributions: recentContributions.map((c) => ({
        id: c.id,
        groupId: c.groupId,
        member: { id: c.member.id, fullName: c.member.user.fullName },
        amount: toMoneyString(c.amount),
        currency: core.group.currency,
        contributionDate: c.contributionDate.toISOString().slice(0, 10),
        contributionType: c.contributionType,
        paymentMethod: c.paymentMethod,
        reference: c.reference,
        recordedBy: { id: c.recordedBy.id, fullName: c.recordedBy.fullName },
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
      recentLoanApplications: recentLoanApplications.map((l) => {
        const totals = computeLoanTotals(l);
        return {
          id: l.id,
          groupId: l.groupId,
          member: {
            id: l.member.id,
            fullName: l.member.user.fullName,
            userId: l.member.userId,
          },
          amount: toMoneyString(l.amount),
          interestRate: toMoneyString(l.interestRate),
          repaymentPeriod: l.repaymentPeriod,
          purpose: l.purpose,
          status: l.status,
          totalPayable: toMoneyString(totals.totalPayable),
          totalRepaid: toMoneyString(totals.totalRepaid),
          outstandingBalance: toMoneyString(totals.outstandingBalance),
          currency: core.group.currency,
          createdAt: l.createdAt.toISOString(),
        };
      }),
      upcomingMeetings: upcomingMeetings.map((m) => ({
        id: m.id,
        groupId: m.groupId,
        title: m.title,
        description: m.description,
        meetingDate: m.meetingDate.toISOString(),
        location: m.location,
        status: m.status,
        attendanceSummary: {
          present: m.attendances.filter(
            (a) => a.status === AttendanceStatus.PRESENT,
          ).length,
          absent: m.attendances.filter(
            (a) => a.status === AttendanceStatus.ABSENT,
          ).length,
          excused: m.attendances.filter(
            (a) => a.status === AttendanceStatus.EXCUSED,
          ).length,
        },
        createdAt: m.createdAt.toISOString(),
      })),
      recentAnnouncements: recentAnnouncements.map((a) => ({
        id: a.id,
        groupId: a.groupId,
        title: a.title,
        content: a.content,
        pinned: a.pinned,
        createdBy: { id: a.createdBy.id, fullName: a.createdBy.fullName },
        createdAt: a.createdAt.toISOString(),
      })),
      attendanceRate,
    };
  }

  async getFinancialSummary(actorUserId: string, groupId: string) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const core = await this.computeCoreFinancials(groupId);

    // Build last 6 months breakdown
    const now = new Date();
    const monthlyMap = new Map<
      string,
      { contributions: number; disbursements: number; repayments: number }
    >();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, { contributions: 0, disbursements: 0, repayments: 0 });
    }

    for (const c of core.contributions) {
      const key = c.contributionDate.toISOString().slice(0, 7);
      const bucket = monthlyMap.get(key);
      if (bucket) {
        bucket.contributions = roundMoney(
          bucket.contributions + Number(c.amount),
        );
      }
    }

    for (const loan of core.loans) {
      if (loan.disbursedAt) {
        const key = loan.disbursedAt.toISOString().slice(0, 7);
        const bucket = monthlyMap.get(key);
        if (bucket) {
          bucket.disbursements = roundMoney(
            bucket.disbursements + Number(loan.amount),
          );
        }
      }
      for (const r of loan.repayments) {
        const key = r.paymentDate.toISOString().slice(0, 7);
        const bucket = monthlyMap.get(key);
        if (bucket) {
          bucket.repayments = roundMoney(bucket.repayments + Number(r.amount));
        }
      }
    }

    return {
      currency: core.group.currency,
      totalContributions: toMoneyString(core.totalContributions),
      totalLoansDisbursed: toMoneyString(core.totalLoansDisbursed),
      totalRepaymentsReceived: toMoneyString(core.totalRepayments),
      totalInterestEarned: toMoneyString(core.totalInterestEarned),
      outstandingLoanPortfolio: toMoneyString(core.outstandingLoans),
      cashBalance: toMoneyString(core.cashBalance),
      arrearsTotal: toMoneyString(core.contributionArrears),
      monthlyBreakdown: [...monthlyMap.entries()].map(([month, v]) => ({
        month,
        contributions: toMoneyString(v.contributions),
        disbursements: toMoneyString(v.disbursements),
        repayments: toMoneyString(v.repayments),
      })),
    };
  }

  async getContributionsReport(
    actorUserId: string,
    groupId: string,
    query: { from?: string; to?: string },
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { currency: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    const items = await this.prisma.contribution.findMany({
      where: {
        groupId,
        status: { not: ContributionStatus.REVERSED },
        ...(query.from || query.to
          ? {
              contributionDate: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        recordedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { contributionDate: 'desc' },
    });

    const total = roundMoney(
      items.reduce((sum, c) => sum + Number(c.amount), 0),
    );

    return {
      total: toMoneyString(total),
      currency: group.currency,
      items: items.map((c) => ({
        id: c.id,
        groupId: c.groupId,
        member: { id: c.member.id, fullName: c.member.user.fullName },
        amount: toMoneyString(c.amount),
        currency: group.currency,
        contributionDate: c.contributionDate.toISOString().slice(0, 10),
        contributionType: c.contributionType,
        paymentMethod: c.paymentMethod,
        reference: c.reference,
        recordedBy: { id: c.recordedBy.id, fullName: c.recordedBy.fullName },
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async getLoansReport(
    actorUserId: string,
    groupId: string,
    query: { from?: string; to?: string; status?: LoanStatus },
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { currency: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    const items = await this.prisma.loan.findMany({
      where: {
        groupId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.from || query.to
          ? {
              createdAt: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          select: { amount: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalDisbursed = roundMoney(
      items
        .filter((l) =>
          (
            [
              LoanStatus.ACTIVE,
              LoanStatus.COMPLETED,
              LoanStatus.DEFAULTED,
            ] as LoanStatus[]
          ).includes(l.status),
        )
        .reduce((sum, l) => sum + Number(l.amount), 0),
    );

    return {
      totalDisbursed: toMoneyString(totalDisbursed),
      currency: group.currency,
      items: items.map((l) => {
        const totals = computeLoanTotals(l);
        return {
          id: l.id,
          groupId: l.groupId,
          member: {
            id: l.member.id,
            fullName: l.member.user.fullName,
            userId: l.member.userId,
          },
          amount: toMoneyString(l.amount),
          interestRate: toMoneyString(l.interestRate),
          repaymentPeriod: l.repaymentPeriod,
          purpose: l.purpose,
          status: l.status,
          totalPayable: toMoneyString(totals.totalPayable),
          totalRepaid: toMoneyString(totals.totalRepaid),
          outstandingBalance: toMoneyString(totals.outstandingBalance),
          currency: group.currency,
          createdAt: l.createdAt.toISOString(),
        };
      }),
    };
  }

  async getRepaymentsReport(
    actorUserId: string,
    groupId: string,
    query: { from?: string; to?: string },
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { currency: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    const items = await this.prisma.loanRepayment.findMany({
      where: {
        loan: { groupId },
        status: { not: RepaymentStatus.REVERSED },
        ...(query.from || query.to
          ? {
              paymentDate: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        loan: {
          include: {
            member: { include: { user: { select: { fullName: true } } } },
          },
        },
        recordedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { paymentDate: 'desc' },
    });

    const totalRepaid = roundMoney(
      items.reduce((sum, r) => sum + Number(r.amount), 0),
    );

    return {
      totalRepaid: toMoneyString(totalRepaid),
      currency: group.currency,
      items: items.map((r) => ({
        id: r.id,
        loanId: r.loanId,
        memberName: r.loan.member.user.fullName,
        amount: toMoneyString(r.amount),
        principalAllocated: toMoneyString(r.principalAllocated),
        interestAllocated: toMoneyString(r.interestAllocated),
        paymentDate: r.paymentDate.toISOString().slice(0, 10),
        paymentMethod: r.paymentMethod,
        reference: r.reference,
        recordedBy: { id: r.recordedBy.id, fullName: r.recordedBy.fullName },
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async getMembersReport(actorUserId: string, groupId: string) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const members = await this.prisma.groupMembership.findMany({
      where: { groupId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phoneNumber: true,
          },
        },
        roles: {
          where: { revokedAt: null },
          include: { role: { select: { code: true } } },
        },
        contributions: {
          where: { status: { not: ContributionStatus.REVERSED } },
          select: { amount: true },
        },
        loans: {
          where: { status: { in: [LoanStatus.ACTIVE, LoanStatus.DEFAULTED] } },
          include: {
            repayments: {
              where: { status: { not: RepaymentStatus.REVERSED } },
              select: { amount: true },
            },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return {
      totalMembers: members.length,
      members: members.map((m) => {
        const codes = m.roles
          .map((r) => r.role.code)
          .filter((c): c is GroupRoleCode => c !== null);
        const totalContributed = roundMoney(
          m.contributions.reduce((sum, c) => sum + Number(c.amount), 0),
        );
        const outstandingLoans = roundMoney(
          m.loans.reduce(
            (sum, l) => sum + computeLoanTotals(l).outstandingBalance,
            0,
          ),
        );
        return {
          id: m.id,
          user: m.user,
          role: resolvePrimaryRole(codes),
          status: m.status,
          joinedAt: m.joinedAt.toISOString(),
          totalContributed: toMoneyString(totalContributed),
          outstandingLoans: toMoneyString(outstandingLoans),
        };
      }),
    };
  }

  async exportReport(
    actorUserId: string,
    groupId: string,
    type: 'contributions' | 'loans' | 'repayments' | 'members',
    format: 'csv' | 'json' = 'csv',
  ): Promise<{ contentType: string; filename: string; body: string }> {
    let payload: unknown;
    let csv = '';

    switch (type) {
      case 'contributions': {
        const report = await this.getContributionsReport(actorUserId, groupId, {});
        payload = report;
        csv = toCsv(
          ['Date', 'Member', 'Type', 'Method', 'Amount', 'Currency', 'Reference', 'Status'],
          report.items.map((i) => [
            i.contributionDate,
            i.member.fullName,
            i.contributionType,
            i.paymentMethod,
            i.amount,
            i.currency,
            i.reference ?? '',
            i.status,
          ]),
        );
        break;
      }
      case 'loans': {
        const report = await this.getLoansReport(actorUserId, groupId, {});
        payload = report;
        csv = toCsv(
          ['Member', 'Amount', 'InterestRate', 'PeriodMonths', 'TotalPayable', 'TotalRepaid', 'Outstanding', 'Status'],
          report.items.map((i) => [
            i.member.fullName,
            i.amount,
            i.interestRate,
            i.repaymentPeriod,
            i.totalPayable,
            i.totalRepaid,
            i.outstandingBalance,
            i.status,
          ]),
        );
        break;
      }
      case 'repayments': {
        const report = await this.getRepaymentsReport(actorUserId, groupId, {});
        payload = report;
        csv = toCsv(
          ['Date', 'Member', 'LoanId', 'Amount', 'Principal', 'Interest', 'Method', 'Reference'],
          report.items.map((i) => [
            i.paymentDate,
            i.memberName,
            i.loanId,
            i.amount,
            i.principalAllocated,
            i.interestAllocated,
            i.paymentMethod,
            i.reference ?? '',
          ]),
        );
        break;
      }
      case 'members': {
        const report = await this.getMembersReport(actorUserId, groupId);
        payload = report;
        csv = toCsv(
          ['FullName', 'Email', 'Phone', 'Role', 'Status', 'TotalContributed', 'OutstandingLoans', 'JoinedAt'],
          report.members.map((m) => [
            m.user.fullName,
            m.user.email,
            m.user.phoneNumber ?? '',
            m.role,
            m.status,
            m.totalContributed,
            m.outstandingLoans,
            m.joinedAt,
          ]),
        );
        break;
      }
      default:
        throw new BadRequestException(
          'Invalid report type. Use contributions, loans, repayments, or members',
        );
    }

    if (format === 'json') {
      return {
        contentType: 'application/json',
        filename: `chama-${type}-report.json`,
        body: JSON.stringify(payload, null, 2),
      };
    }

    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `chama-${type}-report.csv`,
      body: csv,
    };
  }
}
