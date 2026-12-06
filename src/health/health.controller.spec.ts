import { Test, TestingModule } from '@nestjs/testing';
import { AppConfigModule } from '../config/app-config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('HealthController', () => {
  let healthController: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppConfigModule, PrismaModule],
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();

    healthController = module.get<HealthController>(HealthController);
  });

  it('should return healthy service metadata', () => {
    const result = healthController.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('chamatracker-api');
    expect(typeof result.environment).toBe('string');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('should report database readiness safely without credentials', async () => {
    const result = await healthController.getDatabaseHealth();

    expect(result.service).toBe('chamatracker-api');
    expect(result.database).toMatchObject({
      configured: false,
      status: 'not_configured',
    });
  });
});
