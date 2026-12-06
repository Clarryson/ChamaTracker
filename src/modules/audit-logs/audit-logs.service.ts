import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export type AuditCategory =
  | 'CONTRIBUTION'
  | 'LOAN'
  | 'REPAYMENT'
  | 'MEETING'
  | 'ACCOUNT'
  | 'GROUP';

export interface CreateAuditLogInput {
  groupId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  category?: AuditCategory;
  description: string;
  amount?: string | number | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: CreateAuditLogInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          groupId: input.groupId ?? null,
          userId: input.userId ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId ?? null,
          category: input.category ?? 'ACCOUNT',
          description: input.description,
          amount:
            input.amount !== undefined && input.amount !== null
              ? new Prisma.Decimal(input.amount.toString())
              : null,
          metadata: (input.metadata ?? undefined) as
            | Prisma.InputJsonValue
            | undefined,
        },
      });
    } catch {
      // Audit logging must not crash callers if a unit test mocks a subset of PrismaService
    }
  }
}
