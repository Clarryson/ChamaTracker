import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  GroupRoleCode,
  MembershipStatus,
  RoleScope,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export type EffectiveGroupRole =
  | 'CHAIRPERSON'
  | 'TREASURER'
  | 'SECRETARY'
  | 'MEMBER';

export interface ActiveMemberContext {
  membershipId: string;
  groupId: string;
  userId: string;
  role: EffectiveGroupRole;
  rawRoles: GroupRoleCode[];
}

const ROLE_PRIORITY: Record<GroupRoleCode, number> = {
  GROUP_ADMIN: 1,
  CHAIRPERSON: 2,
  TREASURER: 3,
  SECRETARY: 4,
  LOAN_OFFICER: 5,
  MEMBER: 6,
};

/** Maps internal GroupRoleCode values to the 4 canonical Chama Tracker v1 roles. */
export function resolvePrimaryRole(
  codes: readonly GroupRoleCode[],
): EffectiveGroupRole {
  if (codes.length === 0) {
    return 'MEMBER';
  }
  const sorted = [...codes].sort(
    (a, b) => (ROLE_PRIORITY[a] ?? 99) - (ROLE_PRIORITY[b] ?? 99),
  );
  const top = sorted[0];
  if (top === GroupRoleCode.GROUP_ADMIN || top === GroupRoleCode.CHAIRPERSON) {
    return 'CHAIRPERSON';
  }
  if (top === GroupRoleCode.TREASURER) {
    return 'TREASURER';
  }
  if (top === GroupRoleCode.SECRETARY) {
    return 'SECRETARY';
  }
  return 'MEMBER';
}

const SYSTEM_GROUP_ROLES: Array<{
  code: GroupRoleCode;
  slug: string;
  name: string;
  description: string;
}> = [
  {
    code: GroupRoleCode.CHAIRPERSON,
    slug: 'chairperson',
    name: 'Chairperson',
    description: 'Primary group administrator responsible for overall chama management',
  },
  {
    code: GroupRoleCode.TREASURER,
    slug: 'treasurer',
    name: 'Treasurer',
    description: 'Responsible for recording contributions, repayments, and financial records',
  },
  {
    code: GroupRoleCode.SECRETARY,
    slug: 'secretary',
    name: 'Secretary',
    description: 'Manages group meetings, attendance, minutes, and announcements',
  },
  {
    code: GroupRoleCode.MEMBER,
    slug: 'member',
    name: 'Member',
    description: 'Ordinary chama member with access to personal records and group info',
  },
];

@Injectable()
export class GroupAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ensures a system group Role record exists in the database and returns its ID. */
  async ensureSystemRole(code: GroupRoleCode): Promise<string> {
    const existing = await this.prisma.role.findFirst({
      where: {
        scope: RoleScope.GROUP,
        groupId: null,
        code,
      },
      select: { id: true },
    });

    if (existing) {
      return existing.id;
    }

    const meta =
      SYSTEM_GROUP_ROLES.find((r) => r.code === code) ?? {
        code,
        slug: code.toLowerCase(),
        name: code,
        description: `${code} group role`,
      };

    const created = await this.prisma.role.create({
      data: {
        scope: RoleScope.GROUP,
        groupId: null,
        code: meta.code,
        slug: meta.slug,
        name: meta.name,
        description: meta.description,
        isSystem: true,
      },
      select: { id: true },
    });

    return created.id;
  }

  /** Returns the user's single active group membership (v1 supports one active chama per user). */
  async getActiveMembershipForUser(
    userId: string,
  ): Promise<ActiveMemberContext | null> {
    const membership = await this.prisma.groupMembership.findFirst({
      where: {
        userId,
        status: MembershipStatus.ACTIVE,
      },
      select: {
        id: true,
        groupId: true,
        userId: true,
        roles: {
          where: { revokedAt: null },
          select: {
            role: {
              select: { code: true },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    if (!membership) {
      return null;
    }

    const rawRoles = membership.roles
      .map((r) => r.role.code)
      .filter((c): c is GroupRoleCode => c !== null);

    return {
      membershipId: membership.id,
      groupId: membership.groupId,
      userId: membership.userId,
      role: resolvePrimaryRole(rawRoles),
      rawRoles,
    };
  }

  /** Verifies that `userId` is an ACTIVE member of `groupId`. */
  async requireMembership(
    userId: string,
    groupId: string,
  ): Promise<ActiveMemberContext> {
    const membership = await this.prisma.groupMembership.findFirst({
      where: {
        userId,
        groupId,
        status: MembershipStatus.ACTIVE,
      },
      select: {
        id: true,
        groupId: true,
        userId: true,
        roles: {
          where: { revokedAt: null },
          select: {
            role: {
              select: { code: true },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this chama group',
      );
    }

    const rawRoles = membership.roles
      .map((r) => r.role.code)
      .filter((c): c is GroupRoleCode => c !== null);

    return {
      membershipId: membership.id,
      groupId: membership.groupId,
      userId: membership.userId,
      role: resolvePrimaryRole(rawRoles),
      rawRoles,
    };
  }

  /** Verifies active membership in `groupId` and that the member holds one of `allowedRoles`. */
  async requireRoles(
    userId: string,
    groupId: string,
    allowedRoles: readonly EffectiveGroupRole[],
  ): Promise<ActiveMemberContext> {
    const ctx = await this.requireMembership(userId, groupId);
    if (!allowedRoles.includes(ctx.role)) {
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }
    return ctx;
  }
}
