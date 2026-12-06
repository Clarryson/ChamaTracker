import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  parseNonNegativeMoney,
  toMoneyString,
} from '../../common/index.js';
import {
  GroupRoleCode,
  MembershipStatus,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type {
  CreateGroupDto,
  UpdateGroupDto,
  UpdateGroupSettingsDto,
} from './dto/groups.dto.js';

function generateGroupCode(name: string): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6)
    .padEnd(3, 'X');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `${slug}-${suffix}`;
}

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private serializeGroup(
    group: {
      id: string;
      name: string;
      code: string;
      description: string | null;
      registrationNumber: string | null;
      location: string | null;
      currency: string;
      contributionAmount: Prisma.Decimal;
      contributionFrequency: string;
      createdById: string;
      status: string;
      createdAt: Date;
    },
    totalMembers?: number,
  ) {
    return {
      id: group.id,
      name: group.name,
      code: group.code,
      description: group.description,
      registrationNumber: group.registrationNumber,
      location: group.location,
      currency: group.currency,
      contributionAmount: toMoneyString(group.contributionAmount),
      contributionFrequency: group.contributionFrequency,
      createdById: group.createdById,
      status: group.status,
      ...(totalMembers !== undefined ? { totalMembers } : {}),
      createdAt: group.createdAt.toISOString(),
    };
  }

  async createGroup(userId: string, dto: CreateGroupDto) {
    const existingMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);
    if (existingMembership) {
      throw new ConflictException(
        'User already belongs to an active chama group',
      );
    }

    const contributionAmount = parseNonNegativeMoney(
      dto.contributionAmount,
      'contributionAmount',
    );
    const chairpersonRoleId = await this.groupAccess.ensureSystemRole(
      GroupRoleCode.CHAIRPERSON,
    );

    const group = await this.prisma.$transaction(async (tx) => {
      const createdGroup = await tx.group.create({
        data: {
          name: dto.name.trim(),
          code: generateGroupCode(dto.name),
          description: dto.description?.trim() || null,
          registrationNumber: dto.registrationNumber?.trim() || null,
          location: dto.location?.trim() || null,
          currency: (dto.currency ?? 'KES').toUpperCase(),
          contributionAmount: new Prisma.Decimal(contributionAmount.toFixed(2)),
          contributionFrequency: dto.contributionFrequency,
          createdById: userId,
          settings: {
            create: {
              contributionAmount: new Prisma.Decimal(
                contributionAmount.toFixed(2),
              ),
              contributionFrequency: dto.contributionFrequency,
            },
          },
        },
      });

      const membership = await tx.groupMembership.create({
        data: {
          groupId: createdGroup.id,
          userId,
          status: MembershipStatus.ACTIVE,
        },
      });

      await tx.groupMembershipRole.create({
        data: {
          membershipId: membership.id,
          groupId: createdGroup.id,
          roleId: chairpersonRoleId,
          assignedById: userId,
        },
      });

      return createdGroup;
    });

    await this.auditLogs.log({
      groupId: group.id,
      userId,
      action: 'GROUP_CREATED',
      entityType: 'Group',
      entityId: group.id,
      category: 'GROUP',
      description: `Created chama group "${group.name}"`,
    });

    return this.serializeGroup(group, 1);
  }

  async getMyGroup(userId: string) {
    const membership =
      await this.groupAccess.getActiveMembershipForUser(userId);
    if (!membership) {
      throw new NotFoundException('You do not belong to any active chama group');
    }

    return this.getGroupById(userId, membership.groupId);
  }

  async getGroupById(userId: string, groupId: string) {
    await this.groupAccess.requireMembership(userId, groupId);

    const [group, totalMembers] = await Promise.all([
      this.prisma.group.findUnique({ where: { id: groupId } }),
      this.prisma.groupMembership.count({
        where: { groupId, status: MembershipStatus.ACTIVE },
      }),
    ]);

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    return this.serializeGroup(group, totalMembers);
  }

  async updateGroup(userId: string, groupId: string, dto: UpdateGroupDto) {
    await this.groupAccess.requireRoles(userId, groupId, ['CHAIRPERSON']);

    const contributionAmount =
      dto.contributionAmount !== undefined
        ? parseNonNegativeMoney(dto.contributionAmount, 'contributionAmount')
        : undefined;

    const updated = await this.prisma.group.update({
      where: { id: groupId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.registrationNumber !== undefined
          ? { registrationNumber: dto.registrationNumber.trim() || null }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() || null }
          : {}),
        ...(dto.currency !== undefined
          ? { currency: dto.currency.toUpperCase() }
          : {}),
        ...(contributionAmount !== undefined
          ? {
              contributionAmount: new Prisma.Decimal(
                contributionAmount.toFixed(2),
              ),
            }
          : {}),
        ...(dto.contributionFrequency !== undefined
          ? { contributionFrequency: dto.contributionFrequency }
          : {}),
      },
    });

    if (
      contributionAmount !== undefined ||
      dto.contributionFrequency !== undefined
    ) {
      await this.prisma.groupSettings.upsert({
        where: { groupId },
        create: {
          groupId,
          contributionAmount: updated.contributionAmount,
          contributionFrequency: updated.contributionFrequency,
        },
        update: {
          ...(contributionAmount !== undefined
            ? {
                contributionAmount: new Prisma.Decimal(
                  contributionAmount.toFixed(2),
                ),
              }
            : {}),
          ...(dto.contributionFrequency !== undefined
            ? { contributionFrequency: dto.contributionFrequency }
            : {}),
        },
      });
    }

    await this.auditLogs.log({
      groupId,
      userId,
      action: 'GROUP_UPDATED',
      entityType: 'Group',
      entityId: groupId,
      category: 'GROUP',
      description: `Updated group details for "${updated.name}"`,
    });

    const totalMembers = await this.prisma.groupMembership.count({
      where: { groupId, status: MembershipStatus.ACTIVE },
    });

    return this.serializeGroup(updated, totalMembers);
  }

  async getSettings(userId: string, groupId: string) {
    await this.groupAccess.requireMembership(userId, groupId);

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { settings: true },
    });

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const settings =
      group.settings ??
      (await this.prisma.groupSettings.create({
        data: {
          groupId,
          contributionAmount: group.contributionAmount,
          contributionFrequency: group.contributionFrequency,
        },
      }));

    return {
      contributionAmount: toMoneyString(settings.contributionAmount),
      contributionFrequency: settings.contributionFrequency,
      defaultInterestRate: toMoneyString(settings.defaultInterestRate),
      maxLoanMultiplier: toMoneyString(settings.maxLoanMultiplier),
      maxRepaymentPeriodMonths: settings.maxRepaymentPeriodMonths,
      allowAdvanceRepayment: settings.allowAdvanceRepayment,
      lateContributionPenalty: toMoneyString(settings.lateContributionPenalty),
      minMembersForLoanApproval: settings.minMembersForLoanApproval,
    };
  }

  async updateSettings(
    userId: string,
    groupId: string,
    dto: UpdateGroupSettingsDto,
  ) {
    await this.groupAccess.requireRoles(userId, groupId, ['CHAIRPERSON']);

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const contributionAmount =
      dto.contributionAmount !== undefined
        ? parseNonNegativeMoney(dto.contributionAmount, 'contributionAmount')
        : undefined;
    const defaultInterestRate =
      dto.defaultInterestRate !== undefined
        ? parseNonNegativeMoney(dto.defaultInterestRate, 'defaultInterestRate')
        : undefined;
    const maxLoanMultiplier =
      dto.maxLoanMultiplier !== undefined
        ? parseNonNegativeMoney(dto.maxLoanMultiplier, 'maxLoanMultiplier')
        : undefined;
    const lateContributionPenalty =
      dto.lateContributionPenalty !== undefined
        ? parseNonNegativeMoney(
            dto.lateContributionPenalty,
            'lateContributionPenalty',
          )
        : undefined;

    const settings = await this.prisma.groupSettings.upsert({
      where: { groupId },
      create: {
        groupId,
        contributionAmount:
          contributionAmount !== undefined
            ? new Prisma.Decimal(contributionAmount.toFixed(2))
            : group.contributionAmount,
        contributionFrequency:
          dto.contributionFrequency ?? group.contributionFrequency,
        ...(defaultInterestRate !== undefined
          ? {
              defaultInterestRate: new Prisma.Decimal(
                defaultInterestRate.toFixed(2),
              ),
            }
          : {}),
        ...(maxLoanMultiplier !== undefined
          ? {
              maxLoanMultiplier: new Prisma.Decimal(
                maxLoanMultiplier.toFixed(2),
              ),
            }
          : {}),
        ...(dto.maxRepaymentPeriodMonths !== undefined
          ? { maxRepaymentPeriodMonths: dto.maxRepaymentPeriodMonths }
          : {}),
        ...(dto.allowAdvanceRepayment !== undefined
          ? { allowAdvanceRepayment: dto.allowAdvanceRepayment }
          : {}),
        ...(lateContributionPenalty !== undefined
          ? {
              lateContributionPenalty: new Prisma.Decimal(
                lateContributionPenalty.toFixed(2),
              ),
            }
          : {}),
        ...(dto.minMembersForLoanApproval !== undefined
          ? { minMembersForLoanApproval: dto.minMembersForLoanApproval }
          : {}),
      },
      update: {
        ...(contributionAmount !== undefined
          ? {
              contributionAmount: new Prisma.Decimal(
                contributionAmount.toFixed(2),
              ),
            }
          : {}),
        ...(dto.contributionFrequency !== undefined
          ? { contributionFrequency: dto.contributionFrequency }
          : {}),
        ...(defaultInterestRate !== undefined
          ? {
              defaultInterestRate: new Prisma.Decimal(
                defaultInterestRate.toFixed(2),
              ),
            }
          : {}),
        ...(maxLoanMultiplier !== undefined
          ? {
              maxLoanMultiplier: new Prisma.Decimal(
                maxLoanMultiplier.toFixed(2),
              ),
            }
          : {}),
        ...(dto.maxRepaymentPeriodMonths !== undefined
          ? { maxRepaymentPeriodMonths: dto.maxRepaymentPeriodMonths }
          : {}),
        ...(dto.allowAdvanceRepayment !== undefined
          ? { allowAdvanceRepayment: dto.allowAdvanceRepayment }
          : {}),
        ...(lateContributionPenalty !== undefined
          ? {
              lateContributionPenalty: new Prisma.Decimal(
                lateContributionPenalty.toFixed(2),
              ),
            }
          : {}),
        ...(dto.minMembersForLoanApproval !== undefined
          ? { minMembersForLoanApproval: dto.minMembersForLoanApproval }
          : {}),
      },
    });

    if (
      contributionAmount !== undefined ||
      dto.contributionFrequency !== undefined
    ) {
      await this.prisma.group.update({
        where: { id: groupId },
        data: {
          ...(contributionAmount !== undefined
            ? {
                contributionAmount: new Prisma.Decimal(
                  contributionAmount.toFixed(2),
                ),
              }
            : {}),
          ...(dto.contributionFrequency !== undefined
            ? { contributionFrequency: dto.contributionFrequency }
            : {}),
        },
      });
    }

    await this.auditLogs.log({
      groupId,
      userId,
      action: 'GROUP_SETTINGS_UPDATED',
      entityType: 'GroupSettings',
      entityId: settings.id,
      category: 'GROUP',
      description: 'Updated chama group policy settings',
    });

    return {
      contributionAmount: toMoneyString(settings.contributionAmount),
      contributionFrequency: settings.contributionFrequency,
      defaultInterestRate: toMoneyString(settings.defaultInterestRate),
      maxLoanMultiplier: toMoneyString(settings.maxLoanMultiplier),
      maxRepaymentPeriodMonths: settings.maxRepaymentPeriodMonths,
      allowAdvanceRepayment: settings.allowAdvanceRepayment,
      lateContributionPenalty: toMoneyString(settings.lateContributionPenalty),
      minMembersForLoanApproval: settings.minMembersForLoanApproval,
    };
  }
}
