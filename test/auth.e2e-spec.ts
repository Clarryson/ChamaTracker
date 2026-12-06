import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AppConfigService } from '../src/config/app-config.service.js';
import { UserStatus } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  passwordHash: string;
  status: UserStatus;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

describe('Auth Registration API (e2e)', () => {
  let app: INestApplication<App>;
  let users: StoredUser[];

  beforeEach(async () => {
    users = [];

    const mockPrisma = {
      user: {
        findFirst: async (args: {
          where: { OR: Array<{ email?: string; phoneNumber?: string }> };
        }) => {
          const conditions = args.where.OR;
          return (
            users.find((u) =>
              conditions.some(
                (cond) =>
                  (cond.email && u.email === cond.email) ||
                  (cond.phoneNumber && u.phoneNumber === cond.phoneNumber),
              ),
            ) ?? null
          );
        },
        create: async (args: {
          data: {
            fullName: string;
            email: string;
            phoneNumber: string | null;
            passwordHash: string;
            status: UserStatus;
          };
          select: Record<string, boolean>;
        }) => {
          const now = new Date();
          const created: StoredUser = {
            id: randomUUID(),
            fullName: args.data.fullName,
            email: args.data.email,
            phoneNumber: args.data.phoneNumber,
            passwordHash: args.data.passwordHash,
            status: args.data.status,
            isEmailVerified: false,
            isPhoneVerified: false,
            createdAt: now,
            updatedAt: now,
          };
          users.push(created);

          const projected: Record<string, unknown> = {};
          for (const [key, include] of Object.entries(args.select)) {
            if (include) {
              projected[key] = created[key as keyof StoredUser];
            }
          }
          return projected;
        },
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
    configureApp(app, config, { enableSwagger: true });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/v1/auth/register creates user, hashes password, and excludes passwordHash', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: '  Amina Wanjiku  ',
        email: 'AMINA@Chama.Africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      fullName: 'Amina Wanjiku',
      email: 'amina@chama.africa',
      phoneNumber: '+254712345678',
      status: UserStatus.PENDING_VERIFICATION,
      isEmailVerified: false,
      isPhoneVerified: false,
    });
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(users).toHaveLength(1);
    expect(users[0]?.passwordHash).toMatch(/^\$2[abxy]\$/);
  });

  it('POST /api/v1/auth/register rejects duplicate email and duplicate phone number with 409', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Amina Wanjiku',
        email: 'amina@chama.africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      })
      .expect(201);

    const dupEmail = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Another User',
        email: 'AMINA@CHAMA.AFRICA',
        phoneNumber: '+254799999999',
        password: 'StrongPass123!',
      })
      .expect(409);

    expect(dupEmail.body).toMatchObject({
      success: false,
      statusCode: 409,
      code: 'CONFLICT',
    });

    const dupPhone = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Another User',
        email: 'other@chama.africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      })
      .expect(409);

    expect(dupPhone.body).toMatchObject({
      success: false,
      statusCode: 409,
      code: 'CONFLICT',
    });
  });

  it('POST /api/v1/auth/register rejects invalid payload and unknown fields with 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'A',
        email: 'not-an-email',
        phoneNumber: '0712345678',
        password: 'weak',
        role: 'GROUP_ADMIN',
      })
      .expect(400);

    expect(res.body).toMatchObject({
      success: false,
      statusCode: 400,
      code: 'BAD_REQUEST',
    });
    expect(Array.isArray(res.body.message)).toBe(true);
  });

  it('exposes OpenAPI JSON spec including /api/v1/auth/register', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/docs-json')
      .expect(200);

    expect(res.body.paths['/api/v1/auth/register']).toBeDefined();
    expect(res.body.paths['/api/v1/auth/register'].post).toBeDefined();
  });
});
