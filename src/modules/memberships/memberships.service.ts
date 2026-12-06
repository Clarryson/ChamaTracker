import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
  roundMoney,
  toMoneyString,
} from '../../common/index.js';
import {
  ContributionStatus,
  GroupRoleCode,
  InvitationStatus,
  LoanStatus,
  MembershipStatus,
  NotificationType,
  RepaymentStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  GroupAccessService,
  resolvePrimaryRole,
} from '../roles/group-access.service.js';
import type {
  AssignRoleDto,
  InviteMemberDto,
  UpdateMembershipStatusDto,
} from './dto/memberships.dto.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  private serializeMember(member: {
    id: string;
    status: MembershipStatus;
    joinedAt: Date;
    user: {
      id: string;
      fullName: string;
      email: string;
      phoneNumber: string | null;
    };
    roles: Array<{ role: { code: GroupRoleCode | null } }>;
    contributions?: Array<{ amount: { toString(): string } }>;
    loans?: Array<{
      amount: { toString(): string };
      interestRate: { toString(): string };
      status: LoanStatus;
      repayments: Array<{ amount: { toString(): string } }>;
    }>;
  }) {
    const codes = member.roles
      .map((r) => r.role.code)
      .filter((c): c is GroupRoleCode => c !== null);

    const totalContributed = member.contributions
      ? roundMoney(
          member.contributions.reduce((sum, c) => sum + Number(c.amount), 0),
        )
      : undefined;

    let outstandingLoans: number | undefined;
    if (member.loans) {
      outstandingLoans = 0;
      for (const loan of member.loans) {
        if (
          loan.status === LoanStatus.ACTIVE ||
          loan.status === LoanStatus.DEFAULTED
        ) {
          const principal = Number(loan.amount);
          const interest = roundMoney(
            principal * (Number(loan.interestRate) / 100),
          );
          const repaid = roundMoney(
            loan.repayments.reduce((sum, r) => sum + Number(r.amount), 0),
          );
          outstandingLoans = roundMoney(
            outstandingLoans + Math.max(0, principal + interest - repaid),
          );
        }
      }
    }

    return {
      id: member.id,
      user: {
        id: member.user.id,
        fullName: member.user.fullName,
        email: member.user.email,
        phoneNumber: member.user.phoneNumber,
      },
      role: resolvePrimaryRole(codes),
      status: member.status,
      joinedAt: member.joinedAt.toISOString(),
      ...(totalContributed !== undefined
        ? { totalContributed: toMoneyString(totalContributed) }
        : {}),
      ...(outstandingLoans !== undefined
        ? { outstandingLoans: toMoneyString(outstandingLoans) }
        : {}),
    };
  }

  async inviteMember(
    actorUserId: string,
    groupId: string,
    dto: InviteMemberDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, ['CHAIRPERSON']);

    const email = dto.email.trim().toLowerCase();
    const role = dto.role ?? GroupRoleCode.MEMBER;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      const existingMembership = await this.prisma.groupMembership.findFirst({
        where: {
          userId: existingUser.id,
          status: MembershipStatus.ACTIVE,
        },
        select: { groupId: true },
      });
      if (existingMembership?.groupId === groupId) {
        throw new ConflictException(
          'This user is already an active member of this chama',
        );
      }
      if (existingMembership) {
        throw new ConflictException(
          'This user already belongs to another active chama group',
        );
      }
    }

    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const invitation = await this.prisma.groupInvitation.create({
      data: {
        groupId,
        email,
        fullName: dto.fullName?.trim() || null,
        role,
        token,
        status: InvitationStatus.PENDING,
        invitedById: actorUserId,
        expiresAt,
      },
      include: {
        group: { select: { name: true } },
      },
    });

    if (existingUser) {
      await this.notifications.notifyUser({
        userId: existingUser.id,
        title: `Invitation to join ${invitation.group.name}`,
        message: `You have been invited to join ${invitation.group.name} as ${role}.`,
        type: NotificationType.SYSTEM,
      });
    }

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'MEMBER_INVITED',
      entityType: 'GroupInvitation',
      entityId: invitation.id,
      category: 'GROUP',
      description: `Invited ${email} as ${role}`,
    });

    return {
      id: invitation.id,
      token: invitation.token,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt.toISOString(),
      message: `Invitation sent to ${email}`,
    };
  }

  async listMembers(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto & { status?: MembershipStatus; search?: string },
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireMembership(actorUserId, groupId);

    const { page, limit, skip } = normalizePagination(query);
    const search = query.search?.trim();

    const where = {
      groupId,
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            user: {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' as const } },
                { email: { contains: search, mode: 'insensitive' as const } },
                {
                  phoneNumber: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              ],
            },
          }
        : {}),
    };

    const [members, total] = await Promise.all([
      this.prisma.groupMembership.findMany({
        where,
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
            select: {
              amount: true,
              interestRate: true,
              status: true,
              repayments: {
                where: { status: { not: RepaymentStatus.REVERSED } },
                select: { amount: true },
              },
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.groupMembership.count({ where }),
    ]);

    return {
      data: members.map((m) => this.serializeMember(m)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMemberById(
    actorUserId: string,
    groupId: string,
    memberId: string,
  ) {
    const actor = await this.groupAccess.requireMembership(actorUserId, groupId);

    const member = await this.prisma.groupMembership.findFirst({
      where: { id: memberId, groupId },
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
          select: {
            amount: true,
            interestRate: true,
            status: true,
            repayments: {
              where: { status: { not: RepaymentStatus.REVERSED } },
              select: { amount: true },
            },
          },
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    if (actor.role === 'MEMBER' && member.id !== actor.membershipId) {
      throw new ForbiddenException('You can only view your own member profile');
    }

    return this.serializeMember(member);
  }

  async assignRole(
    actorUserId: string,
    groupId: string,
    memberId: string,
    dto: AssignRoleDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, ['CHAIRPERSON']);

    const member = await this.prisma.groupMembership.findFirst({
      where: { id: memberId, groupId },
      include: { user: { select: { id: true, fullName: true } } },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const roleId = await this.groupAccess.ensureSystemRole(dto.role);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.groupMembershipRole.updateMany({
        where: { membershipId: memberId, groupId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.groupMembershipRole.create({
        data: {
          membershipId: memberId,
          groupId,
          roleId,
          assignedById: actorUserId,
        },
      }),
    ]);

    await this.notifications.notifyUser({
      userId: member.user.id,
      title: 'Group role updated',
      message: `Your role in the chama has been updated to ${dto.role}.`,
      type: NotificationType.SYSTEM,
    });

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'MEMBER_ROLE_ASSIGNED',
      entityType: 'GroupMembership',
      entityId: memberId,
      category: 'GROUP',
      description: `Assigned role ${dto.role} to ${member.user.fullName}`,
    });

    return this.getMemberById(actorUserId, groupId, memberId);
  }

  async updateStatus(
    actorUserId: string,
    groupId: string,
    memberId: string,
    dto: UpdateMembershipStatusDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, ['CHAIRPERSON']);

    const member = await this.prisma.groupMembership.findFirst({
      where: { id: memberId, groupId },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const isExiting =
      dto.status === MembershipStatus.EXITED ||
      dto.status === MembershipStatus.REMOVED;

    await this.prisma.groupMembership.update({
      where: { id: memberId },
      data: {
        status: dto.status,
        exitedAt: isExiting ? new Date() : null,
        exitReason: dto.reason?.trim() || null,
      },
    });

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'MEMBER_STATUS_UPDATED',
      entityType: 'GroupMembership',
      entityId: memberId,
      category: 'GROUP',
      description: `Updated membership status of ${member.user.fullName} to ${dto.status}`,
    });

    return this.getMemberById(actorUserId, groupId, memberId);
  }

  async removeMember(
    actorUserId: string,
    groupId: string,
    memberId: string,
  ): Promise<void> {
    const actor = await this.groupAccess.requireRoles(actorUserId, groupId, [
      'CHAIRPERSON',
    ]);

    if (actor.membershipId === memberId) {
      throw new BadRequestException(
        'Chairperson cannot remove themselves from the group',
      );
    }

    const member = await this.prisma.groupMembership.findFirst({
      where: { id: memberId, groupId },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }

    await this.prisma.groupMembership.update({
      where: { id: memberId },
      data: {
        status: MembershipStatus.REMOVED,
        exitedAt: new Date(),
        exitReason: 'Removed by chairperson',
      },
    });

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'MEMBER_REMOVED',
      entityType: 'GroupMembership',
      entityId: memberId,
      category: 'GROUP',
      description: `Removed ${member.user.fullName} from the group`,
    });
  }

  async getInvitation(token: string) {
    const invitation = await this.prisma.groupInvitation.findUnique({
      where: { token },
      include: {
        group: { select: { name: true, location: true } },
        invitedBy: { select: { fullName: true } },
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    const effectiveStatus =
      invitation.status === InvitationStatus.PENDING &&
      invitation.expiresAt <= new Date()
        ? InvitationStatus.EXPIRED
        : invitation.status;

    return {
      token: invitation.token,
      groupName: invitation.group.name,
      groupLocation: invitation.group.location,
      invitedEmail: invitation.email,
      assignedRole: resolvePrimaryRole([invitation.role]),
      invitedByName: invitation.invitedBy.fullName,
      expiresAt: invitation.expiresAt.toISOString(),
      status: effectiveStatus,
    };
  }

  async acceptInvitation(userId: string, token: string) {
    const invitation = await this.prisma.groupInvitation.findUnique({
      where: { token },
      include: { group: { select: { id: true, name: true } } },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(
        `Invitation has already been ${invitation.status.toLowerCase()}`,
      );
    }

    if (invitation.expiresAt <= new Date()) {
      await this.prisma.groupInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new BadRequestException('Invitation has expired');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address',
      );
    }

    const existingMembership =
      await this.groupAccess.getActiveMembershipForUser(userId);
    if (existingMembership) {
      throw new ConflictException(
        'User already belongs to an active chama group',
      );
    }

    const roleId = await this.groupAccess.ensureSystemRole(invitation.role);

    await this.prisma.$transaction(async (tx) => {
      const membership = await tx.groupMembership.create({
        data: {
          groupId: invitation.groupId,
          userId,
          status: MembershipStatus.ACTIVE,
          invitedById: invitation.invitedById,
        },
      });

      await tx.groupMembershipRole.create({
        data: {
          membershipId: membership.id,
          groupId: invitation.groupId,
          roleId,
          assignedById: invitation.invitedById,
        },
      });

      await tx.groupInvitation.update({
        where: { id: invitation.id },
        data: {
          status: InvitationStatus.ACCEPTED,
          respondedAt: new Date(),
        },
      });
    });

    await this.auditLogs.log({
      groupId: invitation.groupId,
      userId,
      action: 'INVITATION_ACCEPTED',
      entityType: 'GroupInvitation',
      entityId: invitation.id,
      category: 'GROUP',
      description: `${user.fullName} joined ${invitation.group.name}`,
    });

    return {
      groupId: invitation.groupId,
      message: `Successfully joined ${invitation.group.name}`,
    };
  }

  async rejectInvitation(userId: string, token: string) {
    const invitation = await this.prisma.groupInvitation.findUnique({
      where: { token },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(
        `Invitation has already been ${invitation.status.toLowerCase()}`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (!user || user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address',
      );
    }

    await this.prisma.groupInvitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.REJECTED,
        respondedAt: new Date(),
      },
    });

    return { message: 'Invitation rejected' };
  }
}
