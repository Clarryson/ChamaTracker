import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
  parseNonNegativeMoney,
  parsePositiveMoney,
  roundMoney,
  toMoneyString,
} from '../../common/index.js';
import {
  LoanStatus,
  NotificationType,
  Prisma,
  RepaymentStatus,
  ScheduleStatus,
  TransactionType,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type {
  ApplyLoanDto,
  ApproveLoanDto,
  DisburseLoanDto,
  RejectLoanDto,
} from './dto/loans.dto.js';

export function computeLoanTotals(loan: {
  amount: Prisma.Decimal | number | string;
  interestRate: Prisma.Decimal | number | string;
  repayments?: Array<{ amount: Prisma.Decimal | number | string }>;
}) {
  const principal = roundMoney(Number(loan.amount));
  const rate = Number(loan.interestRate);
  const interestAmount = roundMoney(principal * (rate / 100));
  const totalPayable = roundMoney(principal + interestAmount);
  const totalRepaid = roundMoney(
    (loan.repayments ?? []).reduce((sum, r) => sum + Number(r.amount), 0),
  );
  const outstandingBalance = roundMoney(Math.max(0, totalPayable - totalRepaid));

  return {
    principal,
    interestAmount,
    totalPayable,
    totalRepaid,
    outstandingBalance,
  };
}

export function buildInstallmentSchedule(
  principal: number,
  interestRate: number,
  repaymentPeriod: number,
  startDate: Date,
) {
  const totalInterest = roundMoney(principal * (interestRate / 100));
  const basePrincipal = roundMoney(principal / repaymentPeriod);
  const baseInterest = roundMoney(totalInterest / repaymentPeriod);

  const items: Array<{
    installmentNumber: number;
    dueDate: Date;
    principalDue: Prisma.Decimal;
    interestDue: Prisma.Decimal;
    totalDue: Prisma.Decimal;
    paidAmount: Prisma.Decimal;
    status: ScheduleStatus;
  }> = [];

  let allocatedPrincipal = 0;
  let allocatedInterest = 0;

  for (let i = 1; i <= repaymentPeriod; i += 1) {
    const isLast = i === repaymentPeriod;
    const pDue = isLast
      ? roundMoney(principal - allocatedPrincipal)
      : basePrincipal;
    const iDue = isLast
      ? roundMoney(totalInterest - allocatedInterest)
      : baseInterest;
    allocatedPrincipal = roundMoney(allocatedPrincipal + pDue);
    allocatedInterest = roundMoney(allocatedInterest + iDue);

    const dueDate = new Date(startDate);
    dueDate.setMonth(dueDate.getMonth() + i);

    items.push({
      installmentNumber: i,
      dueDate,
      principalDue: new Prisma.Decimal(pDue.toFixed(2)),
      interestDue: new Prisma.Decimal(iDue.toFixed(2)),
      totalDue: new Prisma.Decimal(roundMoney(pDue + iDue).toFixed(2)),
      paidAmount: new Prisma.Decimal('0.00'),
      status: ScheduleStatus.PENDING,
    });
  }

  return items;
}

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  serializeLoan(loan: {
    id: string;
    groupId: string;
    amount: Prisma.Decimal;
    interestRate: Prisma.Decimal;
    repaymentPeriod: number;
    purpose: string;
    status: LoanStatus;
    approvedAt: Date | null;
    disbursedAt: Date | null;
    rejectionReason: string | null;
    createdAt: Date;
    group: { currency: string };
    member: { id: string; userId: string; user: { fullName: string } };
    approvedBy?: { id: string; fullName: string } | null;
    repayments?: Array<{ amount: Prisma.Decimal }>;
  }) {
    const totals = computeLoanTotals(loan);

    return {
      id: loan.id,
      groupId: loan.groupId,
      member: {
        id: loan.member.id,
        fullName: loan.member.user.fullName,
        userId: loan.member.userId,
      },
      amount: toMoneyString(loan.amount),
      interestRate: toMoneyString(loan.interestRate),
      repaymentPeriod: loan.repaymentPeriod,
      purpose: loan.purpose,
      status: loan.status,
      approvedBy: loan.approvedBy
        ? { id: loan.approvedBy.id, fullName: loan.approvedBy.fullName }
        : null,
      approvedAt: loan.approvedAt ? loan.approvedAt.toISOString() : null,
      disbursedAt: loan.disbursedAt ? loan.disbursedAt.toISOString() : null,
      rejectionReason: loan.rejectionReason,
      totalPayable: toMoneyString(totals.totalPayable),
      totalRepaid: toMoneyString(totals.totalRepaid),
      outstandingBalance: toMoneyString(totals.outstandingBalance),
      currency: loan.group.currency,
      createdAt: loan.createdAt.toISOString(),
    };
  }

  async applyForLoan(userId: string, groupId: string, dto: ApplyLoanDto) {
    const member = await this.groupAccess.requireMembership(userId, groupId);
    const amount = parsePositiveMoney(dto.amount, 'amount');

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { settings: true },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const maxPeriod = group.settings?.maxRepaymentPeriodMonths ?? 24;
    if (dto.repaymentPeriod > maxPeriod) {
      throw new BadRequestException(
        `Repayment period cannot exceed ${maxPeriod} months`,
      );
    }

    const defaultInterestRate = group.settings?.defaultInterestRate ?? new Prisma.Decimal('10.00');

    const created = await this.prisma.loan.create({
      data: {
        groupId,
        memberId: member.membershipId,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        interestRate: defaultInterestRate,
        repaymentPeriod: dto.repaymentPeriod,
        purpose: dto.purpose.trim(),
        status: LoanStatus.PENDING,
      },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { fullName: true } } } },
        approvedBy: { select: { id: true, fullName: true } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          select: { amount: true },
        },
      },
    });

    await this.auditLogs.log({
      groupId,
      userId,
      action: 'LOAN_APPLIED',
      entityType: 'Loan',
      entityId: created.id,
      category: 'LOAN',
      description: `Applied for a loan of ${group.currency} ${toMoneyString(amount)}`,
      amount: amount.toFixed(2),
    });

    return this.serializeLoan(created);
  }

  async listGroupLoans(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto & { status?: LoanStatus },
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const { page, limit, skip } = normalizePagination(query);
    const where: Prisma.LoanWhereInput = {
      groupId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          approvedBy: { select: { id: true, fullName: true } },
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.loan.count({ where }),
    ]);

    return {
      data: items.map((l) => this.serializeLoan(l)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMyLoans(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    const { page, limit, skip } = normalizePagination(query);
    const activeMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);

    if (!activeMembership) {
      return {
        data: [],
        meta: { page, limit, total: 0, totalPages: 1 },
      };
    }

    const where: Prisma.LoanWhereInput = {
      memberId: activeMembership.membershipId,
    };

    const [items, total] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          approvedBy: { select: { id: true, fullName: true } },
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.loan.count({ where }),
    ]);

    return {
      data: items.map((l) => this.serializeLoan(l)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getLoanById(actorUserId: string, loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { fullName: true } } } },
        approvedBy: { select: { id: true, fullName: true } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          select: { amount: true },
        },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    const actor = await this.groupAccess.requireMembership(
      actorUserId,
      loan.groupId,
    );

    if (
      actor.role !== 'CHAIRPERSON' &&
      actor.role !== 'TREASURER' &&
      loan.memberId !== actor.membershipId
    ) {
      throw new ForbiddenException('You do not have permission to view this loan');
    }

    return this.serializeLoan(loan);
  }

  async approveLoan(actorUserId: string, loanId: string, dto: ApproveLoanDto) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    await this.groupAccess.requireRoles(actorUserId, loan.groupId, [
      'CHAIRPERSON',
    ]);

    if (loan.member.user.id === actorUserId) {
      throw new ForbiddenException(
        'Loan applicant cannot approve their own application',
      );
    }

    if (loan.status !== LoanStatus.PENDING) {
      throw new BadRequestException('Loan application has already been processed');
    }

    const interestRate = parseNonNegativeMoney(
      dto.interestRate,
      'interestRate',
    );
    const now = new Date();
    const scheduleItems = buildInstallmentSchedule(
      Number(loan.amount),
      interestRate,
      dto.repaymentPeriod,
      now,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.loanRepaymentSchedule.deleteMany({ where: { loanId } });
      return tx.loan.update({
        where: { id: loanId },
        data: {
          interestRate: new Prisma.Decimal(interestRate.toFixed(2)),
          repaymentPeriod: dto.repaymentPeriod,
          status: LoanStatus.APPROVED,
          approvedById: actorUserId,
          approvedAt: now,
          approvalComments: dto.comments?.trim() || null,
          schedule: {
            create: scheduleItems,
          },
        },
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          approvedBy: { select: { id: true, fullName: true } },
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
      });
    });

    await this.notifications.notifyUser({
      userId: loan.member.user.id,
      title: 'Loan Approved',
      message: `Your loan application of ${loan.group.currency} ${toMoneyString(loan.amount)} has been approved at ${toMoneyString(interestRate)}% interest.`,
      type: NotificationType.LOAN,
    });

    await this.auditLogs.log({
      groupId: loan.groupId,
      userId: actorUserId,
      action: 'LOAN_APPROVED',
      entityType: 'Loan',
      entityId: loanId,
      category: 'LOAN',
      description: `Approved loan of ${loan.group.currency} ${toMoneyString(loan.amount)} for ${loan.member.user.fullName}`,
      amount: toMoneyString(loan.amount),
    });

    return this.serializeLoan(updated);
  }

  async rejectLoan(actorUserId: string, loanId: string, dto: RejectLoanDto) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    await this.groupAccess.requireRoles(actorUserId, loan.groupId, [
      'CHAIRPERSON',
    ]);

    if (loan.status !== LoanStatus.PENDING) {
      throw new BadRequestException('Loan application has already been processed');
    }

    const updated = await this.prisma.loan.update({
      where: { id: loanId },
      data: {
        status: LoanStatus.REJECTED,
        rejectionReason: dto.reason.trim(),
      },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { fullName: true } } } },
        approvedBy: { select: { id: true, fullName: true } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          select: { amount: true },
        },
      },
    });

    await this.notifications.notifyUser({
      userId: loan.member.user.id,
      title: 'Loan Application Rejected',
      message: `Your loan application of ${loan.group.currency} ${toMoneyString(loan.amount)} was rejected: ${dto.reason.trim()}`,
      type: NotificationType.LOAN,
    });

    await this.auditLogs.log({
      groupId: loan.groupId,
      userId: actorUserId,
      action: 'LOAN_REJECTED',
      entityType: 'Loan',
      entityId: loanId,
      category: 'LOAN',
      description: `Rejected loan for ${loan.member.user.fullName}: ${dto.reason.trim()}`,
    });

    return this.serializeLoan(updated);
  }

  async disburseLoan(
    actorUserId: string,
    loanId: string,
    dto: DisburseLoanDto,
  ) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    await this.groupAccess.requireRoles(actorUserId, loan.groupId, [
      'TREASURER',
      'CHAIRPERSON',
    ]);

    if (loan.status !== LoanStatus.APPROVED) {
      throw new BadRequestException(
        'Only APPROVED loans can be disbursed',
      );
    }

    const disbursedAt = dto.disbursementDate
      ? new Date(dto.disbursementDate)
      : new Date();
    const scheduleItems = buildInstallmentSchedule(
      Number(loan.amount),
      Number(loan.interestRate),
      loan.repaymentPeriod,
      disbursedAt,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.loanRepaymentSchedule.deleteMany({ where: { loanId } });
      const activeLoan = await tx.loan.update({
        where: { id: loanId },
        data: {
          status: LoanStatus.ACTIVE,
          disbursedAt,
          disbursementRef: dto.reference?.trim() || null,
          schedule: { create: scheduleItems },
        },
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          approvedBy: { select: { id: true, fullName: true } },
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
      });

      await tx.financialTransaction.create({
        data: {
          groupId: loan.groupId,
          type: TransactionType.LOAN_DISBURSEMENT,
          amount: loan.amount,
          debitAccount: 'LOANS_RECEIVABLE',
          creditAccount: 'CASH_BANK',
          referenceId: loan.id,
          reference: dto.reference?.trim() || null,
          description: `Loan disbursement to ${loan.member.user.fullName}`,
          recordedById: actorUserId,
          transactionDate: disbursedAt,
        },
      });

      return activeLoan;
    });

    await this.notifications.notifyUser({
      userId: loan.member.user.id,
      title: 'Loan Disbursed',
      message: `Your approved loan of ${loan.group.currency} ${toMoneyString(loan.amount)} has been disbursed and is now active.`,
      type: NotificationType.LOAN,
    });

    await this.auditLogs.log({
      groupId: loan.groupId,
      userId: actorUserId,
      action: 'LOAN_DISBURSED',
      entityType: 'Loan',
      entityId: loanId,
      category: 'LOAN',
      description: `Disbursed loan of ${loan.group.currency} ${toMoneyString(loan.amount)} to ${loan.member.user.fullName}`,
      amount: toMoneyString(loan.amount),
    });

    return this.serializeLoan(updated);
  }

  async getLoanSchedule(actorUserId: string, loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        schedule: { orderBy: { installmentNumber: 'asc' } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    const actor = await this.groupAccess.requireMembership(
      actorUserId,
      loan.groupId,
    );
    if (
      actor.role !== 'CHAIRPERSON' &&
      actor.role !== 'TREASURER' &&
      loan.memberId !== actor.membershipId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this loan schedule',
      );
    }

    const now = new Date();
    return loan.schedule.map((item) => {
      const status =
        item.status === ScheduleStatus.PENDING && item.dueDate < now
          ? ScheduleStatus.OVERDUE
          : item.status;

      return {
        installmentNumber: item.installmentNumber,
        dueDate: item.dueDate.toISOString().slice(0, 10),
        principalDue: toMoneyString(item.principalDue),
        interestDue: toMoneyString(item.interestDue),
        totalDue: toMoneyString(item.totalDue),
        paidAmount: toMoneyString(item.paidAmount),
        status,
      };
    });
  }

  async getGroupLoansSummary(actorUserId: string, groupId: string) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const [group, loans] = await Promise.all([
      this.prisma.group.findUnique({
        where: { id: groupId },
        select: { currency: true },
      }),
      this.prisma.loan.findMany({
        where: { groupId },
        include: {
          repayments: {
            where: { status: { not: RepaymentStatus.REVERSED } },
            select: { amount: true },
          },
        },
      }),
    ]);

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    let pendingCount = 0;
    let activeCount = 0;
    let completedCount = 0;
    let totalDisbursed = 0;
    let totalOutstanding = 0;

    for (const loan of loans) {
      if (loan.status === LoanStatus.PENDING) pendingCount += 1;
      if (loan.status === LoanStatus.ACTIVE || loan.status === LoanStatus.DEFAULTED) {
        activeCount += 1;
      }
      if (loan.status === LoanStatus.COMPLETED) completedCount += 1;

      if (
        loan.status === LoanStatus.ACTIVE ||
        loan.status === LoanStatus.COMPLETED ||
        loan.status === LoanStatus.DEFAULTED
      ) {
        totalDisbursed = roundMoney(totalDisbursed + Number(loan.amount));
      }

      if (
        loan.status === LoanStatus.ACTIVE ||
        loan.status === LoanStatus.DEFAULTED
      ) {
        const totals = computeLoanTotals(loan);
        totalOutstanding = roundMoney(
          totalOutstanding + totals.outstandingBalance,
        );
      }
    }

    return {
      totalLoansCount: loans.length,
      pendingCount,
      activeCount,
      completedCount,
      totalDisbursed: toMoneyString(totalDisbursed),
      totalOutstanding: toMoneyString(totalOutstanding),
      currency: group.currency,
    };
  }
}
