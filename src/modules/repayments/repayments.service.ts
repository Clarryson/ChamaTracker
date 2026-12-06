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
import { computeLoanTotals, LoansService } from '../loans/loans.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type { RecordRepaymentDto } from './dto/repayments.dto.js';

@Injectable()
export class RepaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly loansService: LoansService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  private serializeRepayment(
    r: {
      id: string;
      loanId: string;
      amount: Prisma.Decimal;
      principalAllocated: Prisma.Decimal;
      interestAllocated: Prisma.Decimal;
      paymentDate: Date;
      paymentMethod: string;
      reference: string | null;
      status: RepaymentStatus;
      createdAt: Date;
      recordedBy?: { id: string; fullName: string };
    },
    memberName?: string,
  ) {
    return {
      id: r.id,
      loanId: r.loanId,
      ...(memberName ? { memberName } : {}),
      amount: toMoneyString(r.amount),
      principalAllocated: toMoneyString(r.principalAllocated),
      interestAllocated: toMoneyString(r.interestAllocated),
      paymentDate: r.paymentDate.toISOString().slice(0, 10),
      paymentMethod: r.paymentMethod,
      reference: r.reference,
      ...(r.recordedBy
        ? {
            recordedBy: {
              id: r.recordedBy.id,
              fullName: r.recordedBy.fullName,
            },
          }
        : {}),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    };
  }

  async recordRepayment(
    actorUserId: string,
    loanId: string,
    dto: RecordRepaymentDto,
  ) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { include: { settings: true } },
        member: { include: { user: { select: { id: true, fullName: true } } } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          select: {
            amount: true,
            principalAllocated: true,
            interestAllocated: true,
          },
        },
        schedule: { orderBy: { installmentNumber: 'asc' } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Loan not found');
    }

    await this.groupAccess.requireRoles(actorUserId, loan.groupId, [
      'TREASURER',
      'CHAIRPERSON',
    ]);

    if (loan.status === LoanStatus.COMPLETED) {
      throw new BadRequestException(
        'Completed loans cannot receive ordinary repayments',
      );
    }

    if (
      loan.status !== LoanStatus.ACTIVE &&
      loan.status !== LoanStatus.DEFAULTED
    ) {
      throw new BadRequestException(
        'Repayments can only be recorded for ACTIVE or DEFAULTED loans',
      );
    }

    const amount = parsePositiveMoney(dto.amount, 'amount');
    const totals = computeLoanTotals(loan);

    if (amount > totals.outstandingBalance) {
      throw new BadRequestException(
        `Repayment amount (${toMoneyString(amount)}) exceeds outstanding balance (${toMoneyString(totals.outstandingBalance)})`,
      );
    }

    // Allocate interest first (remaining unpaid interest), then principal
    const priorInterestPaid = roundMoney(
      loan.repayments.reduce((sum, r) => sum + Number(r.interestAllocated), 0),
    );
    const remainingInterest = roundMoney(
      Math.max(0, totals.interestAmount - priorInterestPaid),
    );
    const interestAllocated = roundMoney(Math.min(amount, remainingInterest));
    const principalAllocated = roundMoney(
      Math.max(0, amount - interestAllocated),
    );

    const paymentDate = new Date(dto.paymentDate);
    const newRemaining = roundMoney(totals.outstandingBalance - amount);
    const isNowCompleted = newRemaining <= 0;

    const created = await this.prisma.$transaction(async (tx) => {
      const repayment = await tx.loanRepayment.create({
        data: {
          loanId,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          principalAllocated: new Prisma.Decimal(principalAllocated.toFixed(2)),
          interestAllocated: new Prisma.Decimal(interestAllocated.toFixed(2)),
          paymentDate,
          paymentMethod: dto.paymentMethod,
          reference: dto.reference?.trim() || null,
          recordedById: actorUserId,
          status: RepaymentStatus.RECORDED,
        },
        include: {
          recordedBy: { select: { id: true, fullName: true } },
        },
      });

      // Apply payment across repayment schedule installments
      let pool = amount;
      for (const item of loan.schedule) {
        if (pool <= 0) break;
        const due = Number(item.totalDue);
        const alreadyPaid = Number(item.paidAmount);
        const owed = roundMoney(Math.max(0, due - alreadyPaid));
        if (owed <= 0) continue;

        const applied = roundMoney(Math.min(pool, owed));
        const newPaid = roundMoney(alreadyPaid + applied);
        const newStatus =
          newPaid >= due ? ScheduleStatus.PAID : ScheduleStatus.PARTIAL;

        await tx.loanRepaymentSchedule.update({
          where: { id: item.id },
          data: {
            paidAmount: new Prisma.Decimal(newPaid.toFixed(2)),
            status: newStatus,
          },
        });
        pool = roundMoney(pool - applied);
      }

      if (isNowCompleted) {
        await tx.loan.update({
          where: { id: loanId },
          data: { status: LoanStatus.COMPLETED },
        });
      }

      await tx.financialTransaction.create({
        data: {
          groupId: loan.groupId,
          type: TransactionType.LOAN_REPAYMENT,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          debitAccount: 'CASH_BANK',
          creditAccount: 'LOANS_RECEIVABLE',
          referenceId: repayment.id,
          reference: repayment.reference,
          description: `Loan repayment by ${loan.member.user.fullName} (Principal: ${toMoneyString(principalAllocated)}, Interest: ${toMoneyString(interestAllocated)})`,
          recordedById: actorUserId,
          transactionDate: paymentDate,
        },
      });

      return repayment;
    });

    await this.notifications.notifyUser({
      userId: loan.member.user.id,
      title: isNowCompleted ? 'Loan Fully Repaid' : 'Loan Repayment Recorded',
      message: isNowCompleted
        ? `Your repayment of ${loan.group.currency} ${toMoneyString(amount)} has been recorded. Your loan is now fully settled!`
        : `Your repayment of ${loan.group.currency} ${toMoneyString(amount)} has been recorded. Remaining balance: ${loan.group.currency} ${toMoneyString(newRemaining)}.`,
      type: NotificationType.REPAYMENT,
    });

    await this.auditLogs.log({
      groupId: loan.groupId,
      userId: loan.member.user.id,
      action: 'LOAN_REPAYMENT_RECORDED',
      entityType: 'LoanRepayment',
      entityId: created.id,
      category: 'REPAYMENT',
      description: `Recorded loan repayment of ${loan.group.currency} ${toMoneyString(amount)}`,
      amount: amount.toFixed(2),
    });

    return this.serializeRepayment(created, loan.member.user.fullName);
  }

  private async verifyLoanReadAccess(actorUserId: string, loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { fullName: true } } } },
        approvedBy: { select: { id: true, fullName: true } },
        repayments: {
          where: { status: { not: RepaymentStatus.REVERSED } },
          include: { recordedBy: { select: { id: true, fullName: true } } },
          orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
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
      throw new ForbiddenException(
        'You do not have permission to access this loan',
      );
    }

    return loan;
  }

  async listRepayments(
    actorUserId: string,
    loanId: string,
    query: PaginationQueryDto,
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    const loan = await this.verifyLoanReadAccess(actorUserId, loanId);
    const { page, limit, skip } = normalizePagination(query);

    const all = loan.repayments.map((r) =>
      this.serializeRepayment(r, loan.member.user.fullName),
    );
    const total = all.length;

    return {
      data: all.slice(skip, skip + limit),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getBalance(actorUserId: string, loanId: string) {
    const loan = await this.verifyLoanReadAccess(actorUserId, loanId);
    const totals = computeLoanTotals(loan);

    return {
      loanId: loan.id,
      principalAmount: toMoneyString(totals.principal),
      interestAmount: toMoneyString(totals.interestAmount),
      totalPayable: toMoneyString(totals.totalPayable),
      totalRepaid: toMoneyString(totals.totalRepaid),
      outstandingBalance: toMoneyString(totals.outstandingBalance),
      currency: loan.group.currency,
    };
  }

  async getStatement(actorUserId: string, loanId: string) {
    const loan = await this.verifyLoanReadAccess(actorUserId, loanId);
    const totals = computeLoanTotals(loan);
    const schedule = await this.loansService.getLoanSchedule(
      actorUserId,
      loanId,
    );

    return {
      loan: this.loansService.serializeLoan(loan),
      balance: {
        loanId: loan.id,
        principalAmount: toMoneyString(totals.principal),
        interestAmount: toMoneyString(totals.interestAmount),
        totalPayable: toMoneyString(totals.totalPayable),
        totalRepaid: toMoneyString(totals.totalRepaid),
        outstandingBalance: toMoneyString(totals.outstandingBalance),
        currency: loan.group.currency,
      },
      repayments: loan.repayments.map((r) =>
        this.serializeRepayment(r, loan.member.user.fullName),
      ),
      schedule,
    };
  }
}
