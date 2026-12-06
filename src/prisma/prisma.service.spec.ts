import { Test, TestingModule } from '@nestjs/testing';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaModule } from './prisma.module.js';
import { PrismaService, buildPgPoolConfig } from './prisma.service.js';

describe('PrismaService & Supabase Pool Config', () => {
  it('builds SSL-enabled pg.Pool config for Supabase pooled connections without sslmode warnings', () => {
    const poolConfig = buildPgPoolConfig({
      url: 'postgresql://postgres.hqfpgicsckebnhlfyqih:secret@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require',
      directUrl: undefined,
      ssl: true,
      sslRejectUnauthorized: true,
      sslCaPath: undefined,
      poolMax: 12,
    });

    expect(poolConfig.max).toBe(12);
    expect(poolConfig.ssl).toEqual({ rejectUnauthorized: true });
    expect(poolConfig.connectionString).toContain('pgbouncer=true');
    expect(poolConfig.connectionString).not.toContain('sslmode=');
  });

  it('initializes and disconnects cleanly via Nest DI when DATABASE_URL is unset', async () => {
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
    expect(prisma).toBeDefined();
    expect(typeof prisma.$connect).toBe('function');
    expect(typeof prisma.$disconnect).toBe('function');
    expect(prisma.isDatabaseConfigured).toBe(false);
    await expect(prisma.ping()).resolves.toBe(false);
    await expect(prisma.checkDatabaseHealth()).resolves.toEqual({
      configured: false,
      status: 'not_configured',
      sslEnabled: false,
    });

    await module.close();
  });

  it('calls $connect on module init and $disconnect on module destroy when DATABASE_URL is configured', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [PrismaModule],
    })
      .overrideProvider(AppConfigService)
      .useValue({
        isDevelopment: true,
        database: {
          url: 'postgresql://postgres.hqfpgicsckebnhlfyqih:secret@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true',
          directUrl: undefined,
          ssl: true,
          sslRejectUnauthorized: true,
          sslCaPath: undefined,
          poolMax: 10,
        },
      })
      .compile();

    const prisma = module.get(PrismaService);
    const connectSpy = vi.spyOn(prisma, '$connect').mockResolvedValue();
    const disconnectSpy = vi.spyOn(prisma, '$disconnect').mockResolvedValue();
    const querySpy = vi
      .spyOn(prisma, '$queryRaw')
      .mockResolvedValue([{ '?column?': 1 }]);

    expect(prisma.isDatabaseConfigured).toBe(true);

    await module.init();
    expect(connectSpy).toHaveBeenCalledTimes(1);

    const health = await prisma.checkDatabaseHealth();
    expect(querySpy).toHaveBeenCalledTimes(1);
    expect(health).toMatchObject({
      configured: true,
      status: 'connected',
      sslEnabled: true,
      host: 'aws-1-eu-west-1.pooler.supabase.com',
      port: 6543,
    });
    expect(JSON.stringify(health)).not.toContain('secret');

    await module.close();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
