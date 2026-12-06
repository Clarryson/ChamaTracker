import { readFileSync } from 'node:fs';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ChamaRole,
  PERMISSION_DEFINITIONS,
  PermissionKey,
  PermissionScope,
  PlatformRole,
} from '../../common/index.js';
import { MembershipStatus, RoleScope } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationPolicyService } from './authorization-policy.service.js';
import {
  GROUP_ROLE_PERMISSION_MATRIX,
  getPermissionsForGroupRole,
  getPermissionsForPlatformRole,
} from './role-permission.catalog.js';
import { RolesModule } from './roles.module.js';

describe('Role & Permission Architecture', () => {
  it('defines unique reusable permissions with strict GROUP vs PLATFORM scope separation', () => {
    const keys = PERMISSION_DEFINITIONS.map((d) => d.key);
    expect(new Set(keys).size).toBe(keys.length);

    const tuples = PERMISSION_DEFINITIONS.map(
      (d) => `${d.scope}:${d.resource}:${d.action}`,
    );
    expect(new Set(tuples).size).toBe(tuples.length);

    const scopeByKey = new Map(
      PERMISSION_DEFINITIONS.map((d) => [d.key, d.scope]),
    );

    for (const role of Object.values(ChamaRole)) {
      const perms = getPermissionsForGroupRole(role);
      expect(perms.length).toBeGreaterThan(0);
      for (const perm of perms) {
        expect(scopeByKey.get(perm)).toBe(PermissionScope.GROUP);
      }
    }

    for (const role of Object.values(PlatformRole)) {
      const perms = getPermissionsForPlatformRole(role);
      expect(perms.length).toBeGreaterThan(0);
      for (const perm of perms) {
        expect(scopeByKey.get(perm)).toBe(PermissionScope.PLATFORM);
      }
    }
  });

  it('enforces separation of duties for Treasurer vs Chairperson', () => {
    const treasurerPerms = GROUP_ROLE_PERMISSION_MATRIX[ChamaRole.TREASURER];
    expect(treasurerPerms).toContain(PermissionKey.CONTRIBUTIONS_RECORD);
    expect(treasurerPerms).toContain(PermissionKey.LOANS_DISBURSE);
    expect(treasurerPerms).not.toContain(PermissionKey.LOANS_APPROVE);

    const chairPerms = GROUP_ROLE_PERMISSION_MATRIX[ChamaRole.CHAIRPERSON];
    expect(chairPerms).toContain(PermissionKey.LOANS_APPROVE);
    expect(chairPerms).toContain(PermissionKey.GOVERNANCE_APPROVE);
    expect(chairPerms).not.toContain(PermissionKey.CONTRIBUTIONS_RECORD);
    expect(chairPerms).not.toContain(PermissionKey.PLATFORM_GROUPS_MANAGE);
  });

  it('isolates group permission checks strictly to active membership in the requested groupId', async () => {
    const findFirstMock = vi.fn();
    const findPlatformManyMock = vi.fn();

    const module: TestingModule = await Test.createTestingModule({
      imports: [RolesModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        groupMembership: { findFirst: findFirstMock },
        userPlatformRole: { findMany: findPlatformManyMock },
      })
      .compile();

    const policy = module.get(AuthorizationPolicyService);

    // Group A: user is active TREASURER -> can record contributions, cannot approve loans
    findFirstMock.mockResolvedValueOnce({
      id: 'mem-group-a',
      roles: [
        {
          role: {
            slug: 'treasurer',
            permissions: [
              {
                permission: {
                  key: PermissionKey.CONTRIBUTIONS_RECORD,
                  scope: RoleScope.GROUP,
                },
              },
              // Even if malformed data existed, PLATFORM scope permission is filtered out
              {
                permission: {
                  key: PermissionKey.PLATFORM_GROUPS_MANAGE,
                  scope: RoleScope.PLATFORM,
                },
              },
            ],
          },
        },
      ],
    });

    await expect(
      policy.hasGroupPermissions('user-1', 'group-a', [
        PermissionKey.CONTRIBUTIONS_RECORD,
      ]),
    ).resolves.toBe(true);

    expect(findFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          groupId: 'group-a',
          status: MembershipStatus.ACTIVE,
        },
      }),
    );

    // Group B: user has NO active membership -> denied without leaking Group A permissions
    findFirstMock.mockResolvedValueOnce(null);
    await expect(
      policy.hasGroupPermissions('user-1', 'group-b', [
        PermissionKey.CONTRIBUTIONS_RECORD,
      ]),
    ).resolves.toBe(false);

    // Platform role check stays isolated in userPlatformRole
    findPlatformManyMock.mockResolvedValueOnce([
      {
        role: {
          permissions: [
            {
              permission: {
                key: PermissionKey.PLATFORM_AUDIT_LOGS_READ,
                scope: RoleScope.PLATFORM,
              },
            },
          ],
        },
      },
    ]);

    const platformPerms = await policy.getPlatformPermissions('user-1');
    expect(platformPerms.has(PermissionKey.PLATFORM_AUDIT_LOGS_READ)).toBe(true);
    expect(platformPerms.has(PermissionKey.CONTRIBUTIONS_RECORD)).toBe(false);
  });

  it('enforces database-level scope and cross-group isolation constraints in migration SQL', () => {
    const sql = readFileSync(
      'prisma/migrations/20261205232500_add_permissions_and_role_scope/migration.sql',
      'utf8',
    );

    expect(sql).toContain('CREATE TABLE "permissions"');
    expect(sql).toContain('CREATE TABLE "role_permissions"');
    expect(sql).toContain('CREATE TABLE "user_platform_roles"');
    expect(sql).toContain('ADD CONSTRAINT "chk_roles_scope_consistency"');
    expect(sql).toContain(
      'FOREIGN KEY ("membership_id", "group_id") REFERENCES "group_memberships"("id", "group_id")',
    );
    expect(sql).toContain('CREATE TRIGGER "trg_enforce_group_membership_role_scope"');
    expect(sql).toContain('CREATE TRIGGER "trg_enforce_user_platform_role_scope"');
    expect(sql).toContain('CREATE TRIGGER "trg_enforce_role_permission_scope"');
    expect(sql).toContain('Cross-group role leakage blocked');
  });
});
