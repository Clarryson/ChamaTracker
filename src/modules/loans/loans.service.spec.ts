import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { toMoneyString } from '../../common/index.js';
import { LoanStatus, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import {
  buildInstallmentSchedule,
  computeLoanTotals,
  LoansService,
} from './loans.service.js';

describe('LoansService & financial calculations', () => {
  it('computes loan totals and installment schedules accurately with 2-decimal precision', () => {
    const totals = computeLoanTotals({
      amount: '10000.00',
      interestRate: '5.00',
      repayments: [{ amount: '2500.00' }, { amount: '1000.00' }],
    });

    expect(totals.principal).toBe(10000);
    expect(totals.interestAmount).toBe(500);
    expect(totals.totalPayable).toBe(10500);
    expect(totals.totalRepaid).toBe(3500);
    expect(totals.outstandingBalance).toBe(7000);
    expect(toMoneyString(totals.outstandingBalance)).toBe('7000.00');

    const schedule = buildInstallmentSchedule(
      10000,
      5,
      3,
      new Date('2026-12-06T00:00:00.000Z'),
    );
    expect(schedule).toHaveLength(3);
    const totalPrincipal = schedule.reduce(
      (sum, item) => sum + Number(item.principalDue),
      0,
    );
    const totalInterest = schedule.reduce(
      (sum, item) => sum + Number(item.interestDue),
      0,
    );
    expect(Math.round(totalPrincipal * 100) / 100).toBe(10000);
    expect(Math.round(totalInterest * 100) / 100).toBe(500);
  });

  it('prevents a chairperson from approving their own loan application', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        LoansService,
        {
          provide: PrismaService,
          useValue: {
            loan: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'loan-1',
                groupId: 'group-1',
                amount: new Prisma.Decimal('10000.00'),
                status: LoanStatus.PENDING,
                group: { currency: 'KES' },
                member: {
                  id: 'mem-1',
                  user: { id: 'chair-user-1', fullName: 'Chair Person' },
                },
              }),
            },
          },
        },
        {
          provide: GroupAccessService,
          useValue: {
            requireRoles: vi.fn().mockResolvedValue({
              membershipId: 'mem-1',
              groupId: 'group-1',
              userId: 'chair-user-1',
              role: 'CHAIRPERSON',
              rawRoles: ['CHAIRPERSON'],
            }),
          },
        },
        { provide: AuditLogsService, useValue: { log: vi.fn() } },
        { provide: NotificationsService, useValue: { notifyUser: vi.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(LoansService);
    await expect(
      service.approveLoan('chair-user-1', 'loan-1', {
        interestRate: '5.00',
        repaymentPeriod: 5,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects disbursement of a loan that is not in APPROVED status', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        LoansService,
        {
          provide: PrismaService,
          useValue: {
            loan: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'loan-2',
                groupId: 'group-1',
                amount: new Prisma.Decimal('5000.00'),
                status: LoanStatus.PENDING,
                group: { currency: 'KES' },
                member: {
                  id: 'mem-2',
                  user: { id: 'member-2', fullName: 'Member Two' },
                },
              }),
            },
          },
        },
        {
          provide: GroupAccessService,
          useValue: {
            requireRoles: vi.fn().mockResolvedValue({
              membershipId: 'mem-treasurer',
              groupId: 'group-1',
              userId: 'treasurer-1',
              role: 'TREASURER',
              rawRoles: ['TREASURER'],
            }),
          },
        },
        { provide: AuditLogsService, useValue: { log: vi.fn() } },
        { provide: NotificationsService, useValue: { notifyUser: vi.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(LoansService);
    await expect(
      service.disburseLoan('treasurer-1', 'loan-2', {}),
    ).rejects.toThrow(BadRequestException);
  });
});
