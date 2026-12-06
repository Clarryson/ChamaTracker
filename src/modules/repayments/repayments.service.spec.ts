import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  LoanStatus,
  PaymentMethod,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { LoansService } from '../loans/loans.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import { RepaymentsService } from './repayments.service.js';

describe('RepaymentsService', () => {
  it('rejects repayment on a COMPLETED loan', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        RepaymentsService,
        {
          provide: PrismaService,
          useValue: {
            loan: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'loan-1',
                groupId: 'group-1',
                amount: new Prisma.Decimal('10000.00'),
                interestRate: new Prisma.Decimal('5.00'),
                status: LoanStatus.COMPLETED,
                group: { currency: 'KES', settings: null },
                member: { user: { id: 'u1', fullName: 'John Kamau' } },
                repayments: [],
                schedule: [],
              }),
            },
          },
        },
        {
          provide: GroupAccessService,
          useValue: {
            requireRoles: vi.fn().mockResolvedValue({
              membershipId: 'm-t',
              groupId: 'group-1',
              userId: 'treasurer-1',
              role: 'TREASURER',
              rawRoles: ['TREASURER'],
            }),
          },
        },
        { provide: LoansService, useValue: {} },
        { provide: AuditLogsService, useValue: { log: vi.fn() } },
        { provide: NotificationsService, useValue: { notifyUser: vi.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(RepaymentsService);
    await expect(
      service.recordRepayment('treasurer-1', 'loan-1', {
        amount: '1000.00',
        paymentDate: '2026-12-06',
        paymentMethod: PaymentMethod.CASH,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects repayment exceeding outstanding balance', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        RepaymentsService,
        {
          provide: PrismaService,
          useValue: {
            loan: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'loan-2',
                groupId: 'group-1',
                amount: new Prisma.Decimal('10000.00'),
                interestRate: new Prisma.Decimal('5.00'),
                status: LoanStatus.ACTIVE,
                group: { currency: 'KES', settings: null },
                member: { user: { id: 'u1', fullName: 'John Kamau' } },
                repayments: [
                  {
                    amount: new Prisma.Decimal('9500.00'),
                    principalAllocated: new Prisma.Decimal('9000.00'),
                    interestAllocated: new Prisma.Decimal('500.00'),
                  },
                ],
                schedule: [],
              }),
            },
          },
        },
        {
          provide: GroupAccessService,
          useValue: {
            requireRoles: vi.fn().mockResolvedValue({
              membershipId: 'm-t',
              groupId: 'group-1',
              userId: 'treasurer-1',
              role: 'TREASURER',
              rawRoles: ['TREASURER'],
            }),
          },
        },
        { provide: LoansService, useValue: {} },
        { provide: AuditLogsService, useValue: { log: vi.fn() } },
        { provide: NotificationsService, useValue: { notifyUser: vi.fn() } },
      ],
    }).compile();

    const service = moduleRef.get(RepaymentsService);
    await expect(
      service.recordRepayment('treasurer-1', 'loan-2', {
        amount: '1500.00',
        paymentDate: '2026-12-06',
        paymentMethod: PaymentMethod.CASH,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
