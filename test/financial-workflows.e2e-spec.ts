import type { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AppConfigService } from '../src/config/app-config.service.js';
import {
  GroupRoleCode,
  LoanStatus,
  MembershipStatus,
  PaymentMethod,
  Prisma,
  UserStatus,
} from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const GROUP_A_ID = '11111111-1111-4111-8111-111111111111';
const GROUP_B_ID = '22222222-2222-4222-8222-222222222222';
const CHAIR_USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TREASURER_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const MEMBER_USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CHAIR_MEM_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const TREASURER_MEM_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const MEMBER_MEM_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const SELF_LOAN_ID = '99999999-9999-4999-8999-999999999991';
const ACTIVE_LOAN_ID = '99999999-9999-4999-8999-999999999992';

describe('Financial Workflows, Auth & Separation-of-Duties (e2e)', () => {
  let app: INestApplication<App>;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('StrongPass123!', 4);
  });

  beforeEach(async () => {
    const users = [
      {
        id: CHAIR_USER_ID,
        fullName: 'Chair Person',
        email: 'chair@chama.africa',
        phoneNumber: '+254700000001',
        passwordHash,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: TREASURER_USER_ID,
        fullName: 'Group Treasurer',
        email: 'treasurer@chama.africa',
        phoneNumber: '+254700000002',
        passwordHash,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: MEMBER_USER_ID,
        fullName: 'Ordinary Member',
        email: 'member@chama.africa',
        phoneNumber: '+254700000003',
        passwordHash,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const memberships = [
      {
        id: CHAIR_MEM_ID,
        groupId: GROUP_A_ID,
        userId: CHAIR_USER_ID,
        status: MembershipStatus.ACTIVE,
        roles: [{ role: { code: GroupRoleCode.CHAIRPERSON } }],
      },
      {
        id: TREASURER_MEM_ID,
        groupId: GROUP_A_ID,
        userId: TREASURER_USER_ID,
        status: MembershipStatus.ACTIVE,
        roles: [{ role: { code: GroupRoleCode.TREASURER } }],
      },
      {
        id: MEMBER_MEM_ID,
        groupId: GROUP_A_ID,
        userId: MEMBER_USER_ID,
        status: MembershipStatus.ACTIVE,
        roles: [{ role: { code: GroupRoleCode.MEMBER } }],
      },
    ];

    const loans = [
      {
        id: SELF_LOAN_ID,
        groupId: GROUP_A_ID,
        memberId: CHAIR_MEM_ID,
        amount: new Prisma.Decimal('10000.00'),
        interestRate: new Prisma.Decimal('5.00'),
        repaymentPeriod: 5,
        purpose: 'Emergency',
        status: LoanStatus.PENDING,
        group: { currency: 'KES', settings: null },
        member: {
          id: CHAIR_MEM_ID,
          userId: CHAIR_USER_ID,
          user: { id: CHAIR_USER_ID, fullName: 'Chair Person' },
        },
        repayments: [],
        schedule: [],
      },
      {
        id: ACTIVE_LOAN_ID,
        groupId: GROUP_A_ID,
        memberId: MEMBER_MEM_ID,
        amount: new Prisma.Decimal('10000.00'),
        interestRate: new Prisma.Decimal('5.00'),
        repaymentPeriod: 5,
        purpose: 'School fees',
        status: LoanStatus.ACTIVE,
        group: { currency: 'KES', settings: null },
        member: {
          id: MEMBER_MEM_ID,
          userId: MEMBER_USER_ID,
          user: { id: MEMBER_USER_ID, fullName: 'Ordinary Member' },
        },
        repayments: [
          {
            amount: new Prisma.Decimal('9500.00'),
            principalAllocated: new Prisma.Decimal('9000.00'),
            interestAllocated: new Prisma.Decimal('500.00'),
          },
        ],
        schedule: [],
      },
    ];

    const mockPrisma = {
      user: {
        findUnique: async (args: { where: { email?: string; id?: string } }) =>
          users.find(
            (u) =>
              (args.where.email && u.email === args.where.email) ||
              (args.where.id && u.id === args.where.id),
          ) ?? null,
      },
      refreshToken: {
        create: async () => ({ id: 'rt-1' }),
      },
      auditLog: {
        create: async () => ({ id: 'audit-1' }),
      },
      groupMembership: {
        findFirst: async (args: {
          where: { userId?: string; groupId?: string; status?: MembershipStatus };
        }) =>
          memberships.find(
            (m) =>
              (!args.where.userId || m.userId === args.where.userId) &&
              (!args.where.groupId || m.groupId === args.where.groupId) &&
              (!args.where.status || m.status === args.where.status),
          ) ?? null,
      },
      loan: {
        findUnique: async (args: { where: { id: string } }) =>
          loans.find((l) => l.id === args.where.id) ?? null,
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    const config = app.get(AppConfigService);
    configureApp(app, config, { enableSwagger: false });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'StrongPass123!' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.accessToken).toBe('string');
    return res.body.data.accessToken as string;
  }

  it('rejects unauthenticated access to protected routes with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer())
      .get(`/api/v1/groups/${GROUP_A_ID}/dashboard`)
      .expect(401);
  });

  it('authenticates user via POST /auth/login and resolves GET /auth/me with role and groupId', async () => {
    const token = await loginAs('chair@chama.africa');

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(meRes.body.data).toMatchObject({
      id: CHAIR_USER_ID,
      email: 'chair@chama.africa',
      role: 'CHAIRPERSON',
      groupId: GROUP_A_ID,
    });
  });

  it('blocks an ordinary MEMBER from recording contributions (403 Forbidden)', async () => {
    const memberToken = await loginAs('member@chama.africa');

    const res = await request(app.getHttpServer())
      .post(`/api/v1/groups/${GROUP_A_ID}/contributions`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        memberId: MEMBER_MEM_ID,
        amount: '2000.00',
        contributionDate: '2026-12-06',
        contributionType: 'MONTHLY',
        paymentMethod: PaymentMethod.CASH,
      })
      .expect(403);

    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(403);
  });

  it('enforces separation of duties: blocks CHAIRPERSON from approving their own loan (403)', async () => {
    const chairToken = await loginAs('chair@chama.africa');

    const res = await request(app.getHttpServer())
      .patch(`/api/v1/loans/${SELF_LOAN_ID}/approve`)
      .set('Authorization', `Bearer ${chairToken}`)
      .send({
        interestRate: '5.00',
        repaymentPeriod: 5,
        comments: 'Self-approval attempt',
      })
      .expect(403);

    expect(res.body.message).toContain('cannot approve their own application');
  });

  it('prevents TREASURER from recording a loan repayment exceeding outstanding balance (400)', async () => {
    const treasurerToken = await loginAs('treasurer@chama.africa');

    // Loan principal 10,000 + 5% interest = 10,500; already repaid 9,500 => remaining 1,000
    const res = await request(app.getHttpServer())
      .post(`/api/v1/loans/${ACTIVE_LOAN_ID}/repayments`)
      .set('Authorization', `Bearer ${treasurerToken}`)
      .send({
        amount: '1500.00',
        paymentDate: '2026-12-06',
        paymentMethod: PaymentMethod.CASH,
        reference: 'OVERPAY-001',
      })
      .expect(400);

    expect(res.body.message).toContain('exceeds outstanding balance');
  });

  it('enforces cross-group isolation: blocks access to a group the user does not belong to (403)', async () => {
    const chairToken = await loginAs('chair@chama.africa');

    await request(app.getHttpServer())
      .get(`/api/v1/groups/${GROUP_B_ID}/dashboard`)
      .set('Authorization', `Bearer ${chairToken}`)
      .expect(403);
  });
});
