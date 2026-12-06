import {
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
  ContributionStatus,
  ContributionType,
  MembershipStatus,
  NotificationType,
  Prisma,
  TransactionType,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type {
  CorrectContributionDto,
  RecordContributionDto,
} from './dto/contributions.dto.js';

@Injectable()
export class ContributionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  private serializeContribution(
    c: {
      id: string;
      groupId: string;
      amount: Prisma.Decimal;
      contributionDate: Date;
      contributionType: ContributionType;
      paymentMethod: string;
      reference: string | null;
      notes: string | null;
      status: ContributionStatus;
      createdAt: Date;
      group: { currency: string };
      member: { id: string; user: { fullName: string } };
      recordedBy: { id: string; fullName: string };
    },
  ) {
    return {
      id: c.id,
      groupId: c.groupId,
      member: {
        id: c.member.id,
        fullName: c.member.user.fullName,
      },
      amount: toMoneyString(c.amount),
      currency: c.group.currency,
      contributionDate: c.contributionDate.toISOString().slice(0, 10),
      contributionType: c.contributionType,
      paymentMethod: c.paymentMethod,
      reference: c.reference,
      recordedBy: {
        id: c.recordedBy.id,
        fullName: c.recordedBy.fullName,
      },
      status: c.status,
      notes: c.notes,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async recordContribution(
    actorUserId: string,
    groupId: string,
    dto: RecordContributionDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'TREASURER',
      'CHAIRPERSON',
    ]);

    const amount = parsePositiveMoney(dto.amount, 'amount');

    const member = await this.prisma.groupMembership.findFirst({
      where: { id: dto.memberId, groupId, status: MembershipStatus.ACTIVE },
      include: { user: { select: { id: true, fullName: true } } },
    });

    if (!member) {
      throw new NotFoundException(
        'Active member not found in this chama group',
      );
    }

    const contributionDate = new Date(dto.contributionDate);

    const created = await this.prisma.$transaction(async (tx) => {
      const contribution = await tx.contribution.create({
        data: {
          groupId,
          memberId: member.id,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          contributionDate,
          contributionType: dto.contributionType,
          paymentMethod: dto.paymentMethod,
          reference: dto.reference?.trim() || null,
          notes: dto.notes?.trim() || null,
          recordedById: actorUserId,
          status: ContributionStatus.RECORDED,
        },
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.financialTransaction.create({
        data: {
          groupId,
          type: TransactionType.CONTRIBUTION,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          debitAccount: 'CASH_BANK',
          creditAccount: 'MEMBER_CONTRIBUTIONS',
          referenceId: contribution.id,
          reference: contribution.reference,
          description: `Contribution (${dto.contributionType}) by ${member.user.fullName}`,
          recordedById: actorUserId,
          transactionDate: contributionDate,
        },
      });

      return contribution;
    });

    await this.notifications.notifyUser({
      userId: member.user.id,
      title: 'Contribution Recorded',
      message: `Your contribution of ${created.group.currency} ${toMoneyString(amount)} has been recorded.`,
      type: NotificationType.CONTRIBUTION,
    });

    await this.auditLogs.log({
      groupId,
      userId: member.user.id,
      action: 'CONTRIBUTION_RECORDED',
      entityType: 'Contribution',
      entityId: created.id,
      category: 'CONTRIBUTION',
      description: `Recorded ${dto.contributionType} contribution of ${created.group.currency} ${toMoneyString(amount)}`,
      amount: amount.toFixed(2),
    });

    return this.serializeContribution(created);
  }

  async listGroupContributions(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto & {
      memberId?: string;
      contributionType?: ContributionType;
      from?: string;
      to?: string;
    },
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);

    const { page, limit, skip } = normalizePagination(query);

    const where: Prisma.ContributionWhereInput = {
      groupId,
      ...(query.memberId ? { memberId: query.memberId } : {}),
      ...(query.contributionType
        ? { contributionType: query.contributionType }
        : {}),
      ...(query.from || query.to
        ? {
            contributionDate: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.contribution.findMany({
        where,
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ contributionDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.contribution.count({ where }),
    ]);

    return {
      data: items.map((c) => this.serializeContribution(c)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMyContributions(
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

    const where: Prisma.ContributionWhereInput = {
      memberId: activeMembership.membershipId,
    };

    const [items, total] = await Promise.all([
      this.prisma.contribution.findMany({
        where,
        include: {
          group: { select: { currency: true } },
          member: { include: { user: { select: { fullName: true } } } },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ contributionDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.contribution.count({ where }),
    ]);

    return {
      data: items.map((c) => this.serializeContribution(c)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getContributionById(actorUserId: string, id: string) {
    const contribution = await this.prisma.contribution.findUnique({
      where: { id },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { id: true, fullName: true } } } },
        recordedBy: { select: { id: true, fullName: true } },
      },
    });

    if (!contribution) {
      throw new NotFoundException('Contribution not found');
    }

    const actor = await this.groupAccess.requireMembership(
      actorUserId,
      contribution.groupId,
    );

    if (
      actor.role !== 'CHAIRPERSON' &&
      actor.role !== 'TREASURER' &&
      contribution.memberId !== actor.membershipId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this contribution',
      );
    }

    return this.serializeContribution(contribution);
  }

  async correctContribution(
    actorUserId: string,
    id: string,
    dto: CorrectContributionDto,
  ) {
    const existing = await this.prisma.contribution.findUnique({
      where: { id },
      include: {
        member: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Contribution not found');
    }

    await this.groupAccess.requireRoles(actorUserId, existing.groupId, [
      'TREASURER',
      'CHAIRPERSON',
    ]);

    const amount =
      dto.amount !== undefined
        ? parsePositiveMoney(dto.amount, 'amount')
        : undefined;

    const updated = await this.prisma.contribution.update({
      where: { id },
      data: {
        ...(amount !== undefined
          ? { amount: new Prisma.Decimal(amount.toFixed(2)) }
          : {}),
        ...(dto.contributionDate !== undefined
          ? { contributionDate: new Date(dto.contributionDate) }
          : {}),
        ...(dto.contributionType !== undefined
          ? { contributionType: dto.contributionType }
          : {}),
        ...(dto.paymentMethod !== undefined
          ? { paymentMethod: dto.paymentMethod }
          : {}),
        ...(dto.reference !== undefined
          ? { reference: dto.reference.trim() || null }
          : {}),
        ...(dto.reason !== undefined ? { notes: dto.reason.trim() } : {}),
        status: ContributionStatus.CORRECTED,
      },
      include: {
        group: { select: { currency: true } },
        member: { include: { user: { select: { fullName: true } } } },
        recordedBy: { select: { id: true, fullName: true } },
      },
    });

    await this.auditLogs.log({
      groupId: existing.groupId,
      userId: actorUserId,
      action: 'CONTRIBUTION_CORRECTED',
      entityType: 'Contribution',
      entityId: updated.id,
      category: 'CONTRIBUTION',
      description: `Corrected contribution for ${existing.member.user.fullName}${dto.reason ? `: ${dto.reason}` : ''}`,
      amount: toMoneyString(updated.amount),
      metadata: {
        previousAmount: toMoneyString(existing.amount),
        newAmount: toMoneyString(updated.amount),
      },
    });

    return this.serializeContribution(updated);
  }

  private async computeMemberArrears(groupId: string) {
    const [group, members] = await Promise.all([
      this.prisma.group.findUnique({
        where: { id: groupId },
        select: {
          currency: true,
          contributionAmount: true,
          contributionFrequency: true,
        },
      }),
      this.prisma.groupMembership.findMany({
        where: { groupId, status: MembershipStatus.ACTIVE },
        include: {
          user: { select: { fullName: true, email: true } },
          contributions: {
            where: { status: { not: ContributionStatus.REVERSED } },
            select: { amount: true, contributionDate: true },
            orderBy: { contributionDate: 'desc' },
          },
        },
      }),
    ]);

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const perPeriod = Number(group.contributionAmount);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    let totalCollected = 0;
    let collectedThisMonth = 0;
    let expectedTotal = 0;
    let totalArrears = 0;
    let contributingMembersCount = 0;

    const arrearsItems = members.map((member) => {
      const paidAmount = roundMoney(
        member.contributions.reduce((sum, c) => sum + Number(c.amount), 0),
      );
      if (paidAmount > 0) {
        contributingMembersCount += 1;
      }

      totalCollected = roundMoney(totalCollected + paidAmount);
      for (const c of member.contributions) {
        if (c.contributionDate >= startOfMonth) {
          collectedThisMonth = roundMoney(
            collectedThisMonth + Number(c.amount),
          );
        }
      }

      const elapsedDays = Math.max(
        0,
        (now.getTime() - member.joinedAt.getTime()) / (1000 * 60 * 60 * 24),
      );
      const periods =
        group.contributionFrequency === 'WEEKLY'
          ? Math.max(1, Math.floor(elapsedDays / 7) + 1)
          : Math.max(
              1,
              (now.getFullYear() - member.joinedAt.getFullYear()) * 12 +
                (now.getMonth() - member.joinedAt.getMonth()) +
                1,
            );

      const expectedAmount = roundMoney(periods * perPeriod);
      const arrearsAmount = roundMoney(Math.max(0, expectedAmount - paidAmount));
      const periodsMissed =
        perPeriod > 0 ? Math.ceil(arrearsAmount / perPeriod) : 0;

      expectedTotal = roundMoney(expectedTotal + expectedAmount);
      totalArrears = roundMoney(totalArrears + arrearsAmount);

      return {
        memberId: member.id,
        fullName: member.user.fullName,
        email: member.user.email,
        expectedAmount: toMoneyString(expectedAmount),
        paidAmount: toMoneyString(paidAmount),
        arrearsAmount: toMoneyString(arrearsAmount),
        periodsMissed,
        lastContributionDate:
          member.contributions[0]?.contributionDate
            .toISOString()
            .slice(0, 10) ?? null,
      };
    });

    return {
      summary: {
        totalCollected: toMoneyString(totalCollected),
        collectedThisMonth: toMoneyString(collectedThisMonth),
        expectedTotal: toMoneyString(expectedTotal),
        totalArrears: toMoneyString(totalArrears),
        contributingMembersCount,
        currency: group.currency,
      },
      arrearsItems: arrearsItems
        .filter((item) => Number(item.arrearsAmount) > 0)
        .sort((a, b) => Number(b.arrearsAmount) - Number(a.arrearsAmount)),
    };
  }

  async getSummary(actorUserId: string, groupId: string) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);
    const { summary } = await this.computeMemberArrears(groupId);
    return summary;
  }

  async getArrears(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto,
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
      'TREASURER',
    ]);
    const { page, limit, skip } = normalizePagination(query);
    const { arrearsItems } = await this.computeMemberArrears(groupId);
    const total = arrearsItems.length;
    const data = arrearsItems.slice(skip, skip + limit);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
