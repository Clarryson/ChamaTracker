import { readFileSync } from 'node:fs';
import { Test, TestingModule } from '@nestjs/testing';
import { ChamaRole } from '../common/constants/roles.constants.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  GroupRoleCode,
  GroupStatus,
  GroupType,
  MembershipStatus,
  Prisma,
  UserStatus,
} from '../generated/prisma/client.js';
import { PrismaModule } from './prisma.module.js';
import { PrismaService } from './prisma.service.js';

describe('User, Group, GroupMembership & Role Database Relationships', () => {
  it('exposes all models, delegates, enums, and multi-group role relationships via PrismaService DI', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [PrismaModule],
    })
      .overrideProvider(AppConfigService)
      .useValue({
        isDevelopment: false,
        database: {
          url: undefined,
          directUrl: undefined,
          ssl: false,
          sslRejectUnauthorized: true,
          sslCaPath: undefined,
          poolMax: 10,
        },
      })
      .compile();

    await module.init();

    const prisma = module.get(PrismaService);
    expect(typeof prisma.user.create).toBe('function');
    expect(typeof prisma.group.create).toBe('function');
    expect(typeof prisma.groupMembership.create).toBe('function');
    expect(typeof prisma.role.create).toBe('function');
    expect(typeof prisma.permission.create).toBe('function');
    expect(typeof prisma.rolePermission.create).toBe('function');
    expect(typeof prisma.groupMembershipRole.create).toBe('function');
    expect(typeof prisma.userPlatformRole.create).toBe('function');

    expect(Prisma.ModelName).toEqual(
      expect.objectContaining({
        User: 'User',
        Group: 'Group',
        GroupMembership: 'GroupMembership',
        Role: 'Role',
        Permission: 'Permission',
        RolePermission: 'RolePermission',
        GroupMembershipRole: 'GroupMembershipRole',
        UserPlatformRole: 'UserPlatformRole',
        RefreshToken: 'RefreshToken',
        PasswordResetToken: 'PasswordResetToken',
        GroupSettings: 'GroupSettings',
        GroupInvitation: 'GroupInvitation',
        Contribution: 'Contribution',
        Loan: 'Loan',
        LoanRepayment: 'LoanRepayment',
        LoanRepaymentSchedule: 'LoanRepaymentSchedule',
        Meeting: 'Meeting',
        Attendance: 'Attendance',
        Announcement: 'Announcement',
        Notification: 'Notification',
        FinancialTransaction: 'FinancialTransaction',
        AuditLog: 'AuditLog',
      }),
    );

    // Member-specific roles belong on GroupMembershipRole, never on User
    expect(Object.keys(Prisma.UserScalarFieldEnum)).not.toContain('role');
    expect(Object.keys(Prisma.GroupMembershipScalarFieldEnum)).toEqual(
      expect.arrayContaining([
        'id',
        'groupId',
        'userId',
        'status',
        'joinedAt',
        'exitedAt',
        'exitReason',
        'invitedById',
        'createdAt',
        'updatedAt',
      ]),
    );
    expect(Object.keys(Prisma.RoleScalarFieldEnum)).toEqual(
      expect.arrayContaining([
        'id',
        'groupId',
        'code',
        'slug',
        'name',
        'description',
        'isSystem',
        'createdAt',
        'updatedAt',
      ]),
    );
    expect(Object.keys(Prisma.GroupMembershipRoleScalarFieldEnum)).toEqual(
      expect.arrayContaining([
        'id',
        'membershipId',
        'roleId',
        'assignedById',
        'assignedAt',
        'revokedAt',
      ]),
    );

    // Align Nest RBAC constants with Prisma GroupRoleCode enum
    expect(ChamaRole).toEqual(GroupRoleCode);
    expect(Object.values(GroupRoleCode)).toEqual([
      'GROUP_ADMIN',
      'CHAIRPERSON',
      'TREASURER',
      'SECRETARY',
      'LOAN_OFFICER',
      'MEMBER',
    ]);
    expect(Object.values(MembershipStatus)).toEqual([
      'PENDING',
      'ACTIVE',
      'SUSPENDED',
      'EXITED',
      'REMOVED',
    ]);
    expect(Object.values(UserStatus)).toContain('ACTIVE');
    expect(Object.values(GroupType)).toContain('TABLE_BANKING');
    expect(Object.values(GroupStatus)).toContain('ACTIVE');

    // Compile-time & structural verification of multi-group memberships with per-group roles
    const createGroupPayload: Prisma.GroupCreateInput = {
      name: 'Umoja Women Chama',
      code: 'UMOJA-001',
      type: GroupType.TABLE_BANKING,
      createdBy: {
        connect: { id: '00000000-0000-0000-0000-000000000001' },
      },
    };

    const createMembershipWithRoles: Prisma.GroupMembershipCreateInput = {
      group: { connect: { id: '00000000-0000-0000-0000-000000000010' } },
      user: { connect: { id: '00000000-0000-0000-0000-000000000001' } },
      invitedBy: { connect: { id: '00000000-0000-0000-0000-000000000002' } },
      status: MembershipStatus.ACTIVE,
      joinedAt: new Date('2026-01-15T00:00:00Z'),
      roles: {
        create: [
          {
            role: { connect: { id: '00000000-0000-0000-0000-000000000100' } },
            assignedBy: {
              connect: { id: '00000000-0000-0000-0000-000000000002' },
            },
          },
        ],
      },
    };

    const userMultiGroupQuery: Prisma.UserFindUniqueArgs = {
      where: { email: 'member@chama.africa' },
      include: {
        createdGroups: true,
        memberships: {
          include: {
            group: true,
            roles: {
              where: { revokedAt: null },
              include: { role: true },
            },
          },
        },
      },
    };

    expect(createGroupPayload.createdBy.connect?.id).toBeDefined();
    expect(createMembershipWithRoles.status).toBe(MembershipStatus.ACTIVE);
    expect(userMultiGroupQuery.include?.memberships).toBeDefined();

    await module.close();
  });

  it('enforces foreign keys, partial unique active membership, history check, and role indexes in SQL migrations', () => {
    const groupsMigrationSql = readFileSync(
      'prisma/migrations/20261205231500_create_groups_table/migration.sql',
      'utf8',
    );
    const membershipMigrationSql = readFileSync(
      'prisma/migrations/20261205232000_create_group_memberships_and_roles/migration.sql',
      'utf8',
    );

    expect(groupsMigrationSql).toContain(
      'FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE',
    );

    expect(membershipMigrationSql).toContain('CREATE TABLE "group_memberships"');
    expect(membershipMigrationSql).toContain('CREATE TABLE "roles"');
    expect(membershipMigrationSql).toContain(
      'CREATE TABLE "group_membership_roles"',
    );
    expect(membershipMigrationSql).toContain(
      'FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE',
    );
    expect(membershipMigrationSql).toContain(
      'FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE',
    );
    expect(membershipMigrationSql).toContain(
      'FOREIGN KEY ("membership_id") REFERENCES "group_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE',
    );
    expect(membershipMigrationSql).toContain(
      'FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE',
    );
    expect(membershipMigrationSql).toContain(
      'CREATE UNIQUE INDEX "uq_group_memberships_active_user_group"',
    );
    expect(membershipMigrationSql).toContain(
      'WHERE "status" IN (\'PENDING\', \'ACTIVE\', \'SUSPENDED\')',
    );
    expect(membershipMigrationSql).toContain(
      'CHECK ("exited_at" IS NULL OR "exited_at" >= "joined_at")',
    );
    expect(membershipMigrationSql).toContain(
      'CREATE UNIQUE INDEX "uq_roles_system_code"',
    );
    expect(membershipMigrationSql).toContain(
      'CREATE UNIQUE INDEX "uq_membership_roles_active"',
    );
    expect(membershipMigrationSql).not.toMatch(/\b(DROP|TRUNCATE)\b/i);
  });
});
