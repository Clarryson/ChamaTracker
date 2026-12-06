import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
  roundMoney,
  toMoneyString,
} from '../../common/index.js';
import {
  ContributionStatus,
  LoanStatus,
  MeetingStatus,
  Prisma,
  RepaymentStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type { ChangePasswordDto, UpdateProfileDto } from './dto/users.dto.js';

const BCRYPT_SALT_ROUNDS = 12;

const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  status: true,
  isEmailVerified: true,
  isPhoneVerified: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const activeMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);
    return {
      ...user,
      role: activeMembership?.role ?? null,
      groupId: activeMembership?.groupId ?? null,
    };
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const phoneNumber = dto.phoneNumber?.trim();
    if (phoneNumber) {
      const existing = await this.prisma.user.findFirst({
        where: { phoneNumber, id: { not: userId } },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException(
          'An account with this phone number already exists',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined
          ? { fullName: dto.fullName.trim() }
          : {}),
        ...(phoneNumber !== undefined ? { phoneNumber } : {}),
      },
      select: SAFE_USER_SELECT,
    });

    await this.auditLogs.log({
      userId,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: userId,
      category: 'ACCOUNT',
      description: 'Updated personal profile details',
    });

    const activeMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);
    return {
      ...updated,
      role: activeMembership?.role ?? null,
      groupId: activeMembership?.groupId ?? null,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (!user || !user.passwordHash) {
      throw new NotFoundException('User not found');
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.auditLogs.log({
      userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: userId,
      category: 'ACCOUNT',
      description: 'Changed account password',
    });
  }

  async getMyActivity(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<{
    data: Array<{
      id: string;
      action: string;
      description: string;
      category: string;
      amount?: string;
      createdAt: string;
    }>;
    meta: PaginatedMetaDto;
  }> {
    const { page, limit, skip } = normalizePagination(query);
    const where = { userId };

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data: items.map((item) => ({
        id: item.id,
        action: item.action,
        description: item.description,
        category: item.category,
        ...(item.amount !== null ? { amount: toMoneyString(item.amount) } : {}),
        createdAt: item.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMyFinancialSummary(userId: string) {
    const activeMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);

    const recentLogs = await this.prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const recentActivities = recentLogs.map((item) => ({
      id: item.id,
      action: item.action,
      description: item.description,
      category: item.category,
      ...(item.amount !== null ? { amount: toMoneyString(item.amount) } : {}),
      createdAt: item.createdAt.toISOString(),
    }));

    if (!activeMembership) {
      return {
        contributions: {
          totalContributed: '0.00',
          expectedContributions: '0.00',
          arrears: '0.00',
        },
        loans: {
          activeLoans: 0,
          totalBorrowed: '0.00',
          totalRepaid: '0.00',
          outstandingBalance: '0.00',
        },
        upcomingMeetings: [],
        recentActivities,
      };
    }

    const { membershipId, groupId } = activeMembership;

    const [membership, group, contributions, loans, upcomingMeetings] =
      await Promise.all([
        this.prisma.groupMembership.findUnique({
          where: { id: membershipId },
          select: { joinedAt: true },
        }),
        this.prisma.group.findUnique({
          where: { id: groupId },
          select: { contributionAmount: true, contributionFrequency: true },
        }),
        this.prisma.contribution.findMany({
          where: {
            memberId: membershipId,
            status: { not: ContributionStatus.REVERSED },
          },
          select: { amount: true },
        }),
        this.prisma.loan.findMany({
          where: {
            memberId: membershipId,
            status: { in: [LoanStatus.ACTIVE, LoanStatus.COMPLETED, LoanStatus.DEFAULTED] },
          },
          include: {
            repayments: {
              where: { status: { not: RepaymentStatus.REVERSED } },
              select: { amount: true },
            },
          },
        }),
        this.prisma.meeting.findMany({
          where: {
            groupId,
            status: MeetingStatus.SCHEDULED,
            meetingDate: { gte: new Date() },
          },
          orderBy: { meetingDate: 'asc' },
          take: 5,
        }),
      ]);

    const totalContributed = roundMoney(
      contributions.reduce((sum, c) => sum + Number(c.amount), 0),
    );

    const perPeriod = Number(group?.contributionAmount ?? 0);
    const joinedAt = membership?.joinedAt ?? new Date();
    const now = new Date();
    const elapsedDays = Math.max(
      0,
      (now.getTime() - joinedAt.getTime()) / (1000 * 60 * 60 * 24),
    );
    const periods =
      group?.contributionFrequency === 'WEEKLY'
        ? Math.max(1, Math.floor(elapsedDays / 7) + 1)
        : Math.max(
            1,
            (now.getFullYear() - joinedAt.getFullYear()) * 12 +
              (now.getMonth() - joinedAt.getMonth()) +
              1,
          );
    const expectedContributions = roundMoney(periods * perPeriod);
    const arrears = roundMoney(
      Math.max(0, expectedContributions - totalContributed),
    );

    let activeLoans = 0;
    let totalBorrowed = 0;
    let totalRepaid = 0;
    let outstandingBalance = 0;

    for (const loan of loans) {
      const principal = Number(loan.amount);
      const interest = roundMoney(
        principal * (Number(loan.interestRate) / 100),
      );
      const totalPayable = roundMoney(principal + interest);
      const repaid = roundMoney(
        loan.repayments.reduce((sum, r) => sum + Number(r.amount), 0),
      );
      const remaining = roundMoney(Math.max(0, totalPayable - repaid));

      totalBorrowed = roundMoney(totalBorrowed + principal);
      totalRepaid = roundMoney(totalRepaid + repaid);
      if (loan.status === LoanStatus.ACTIVE || loan.status === LoanStatus.DEFAULTED) {
        activeLoans += 1;
        outstandingBalance = roundMoney(outstandingBalance + remaining);
      }
    }

    return {
      contributions: {
        totalContributed: toMoneyString(totalContributed),
        expectedContributions: toMoneyString(expectedContributions),
        arrears: toMoneyString(arrears),
      },
      loans: {
        activeLoans,
        totalBorrowed: toMoneyString(totalBorrowed),
        totalRepaid: toMoneyString(totalRepaid),
        outstandingBalance: toMoneyString(outstandingBalance),
      },
      upcomingMeetings: upcomingMeetings.map((m) => ({
        id: m.id,
        groupId: m.groupId,
        title: m.title,
        description: m.description,
        meetingDate: m.meetingDate.toISOString(),
        location: m.location,
        status: m.status,
        minutes: m.minutes,
        createdAt: m.createdAt.toISOString(),
      })),
      recentActivities,
    };
  }
}
