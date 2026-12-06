import { Injectable } from '@nestjs/common';
import type { PermissionKeyType } from '../../common/index.js';
import { MembershipStatus, RoleScope } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface GroupAuthorizationContext {
  groupId: string;
  userId: string;
  membershipId: string;
  roleSlugs: string[];
  permissions: Set<string>;
}

/**
 * Centralized authorization data resolver.
 * Keeps group-scoped and platform-scoped permission resolution in one place
 * so business services never hardcode role checks or leak permissions across groups.
 */
@Injectable()
export class AuthorizationPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves active roles and permissions for `(userId, groupId)` strictly within that group.
   * Returns `null` if the user does not hold an ACTIVE membership in the target group.
   */
  async getGroupContext(
    userId: string,
    groupId: string,
  ): Promise<GroupAuthorizationContext | null> {
    const membership = await this.prisma.groupMembership.findFirst({
      where: {
        userId,
        groupId,
        status: MembershipStatus.ACTIVE,
      },
      select: {
        id: true,
        roles: {
          where: {
            revokedAt: null,
            role: {
              scope: RoleScope.GROUP,
              OR: [{ groupId: null }, { groupId }],
            },
          },
          select: {
            role: {
              select: {
                slug: true,
                permissions: {
                  select: {
                    permission: {
                      select: {
                        key: true,
                        scope: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      return null;
    }

    const roleSlugs = new Set<string>();
    const permissions = new Set<string>();

    for (const assignment of membership.roles) {
      roleSlugs.add(assignment.role.slug);
      for (const grant of assignment.role.permissions) {
        if (grant.permission.scope === RoleScope.GROUP) {
          permissions.add(grant.permission.key);
        }
      }
    }

    return {
      groupId,
      userId,
      membershipId: membership.id,
      roleSlugs: [...roleSlugs],
      permissions,
    };
  }

  /** Checks whether `userId` holds every required group permission inside `groupId`. */
  async hasGroupPermissions(
    userId: string,
    groupId: string,
    required: readonly PermissionKeyType[],
  ): Promise<boolean> {
    if (required.length === 0) {
      return true;
    }

    const context = await this.getGroupContext(userId, groupId);
    if (!context) {
      return false;
    }

    return required.every((perm) => context.permissions.has(perm));
  }

  /** Resolves active PLATFORM-scoped permissions for `userId` (isolated from group memberships). */
  async getPlatformPermissions(userId: string): Promise<Set<string>> {
    const assignments = await this.prisma.userPlatformRole.findMany({
      where: {
        userId,
        revokedAt: null,
        role: {
          scope: RoleScope.PLATFORM,
          groupId: null,
        },
      },
      select: {
        role: {
          select: {
            permissions: {
              select: {
                permission: {
                  select: {
                    key: true,
                    scope: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const permissions = new Set<string>();
    for (const assignment of assignments) {
      for (const grant of assignment.role.permissions) {
        if (grant.permission.scope === RoleScope.PLATFORM) {
          permissions.add(grant.permission.key);
        }
      }
    }

    return permissions;
  }
}
