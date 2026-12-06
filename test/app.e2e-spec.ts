import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppConfigService } from './../src/config/app-config.service.js';
import { AppModule } from './../src/app.module.js';

describe('App & Architecture Foundation (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const config = app.get(AppConfigService);
    app.setGlobalPrefix(config.apiPrefix);
    await app.init();
  });

  it('/api/v1 (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/v1')
      .expect(200)
      .expect('Hello World!');
  });

  it('/api/v1/health (GET) includes correlation header and health payload', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'chamatracker-api',
    });
    expect(typeof response.body.timestamp).toBe('string');
    expect(typeof response.body.uptimeSeconds).toBe('number');
  });

  it('/api/v1/health/db (GET) returns safe Prisma connectivity metadata', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/db')
      .expect(200);

    expect(response.body).toMatchObject({
      service: 'chamatracker-api',
      database: {
        configured: false,
        status: 'not_configured',
      },
    });
  });

  it('normalizes unknown routes through HttpExceptionFilter', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/non-existent-route')
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 404,
      code: 'NOT_FOUND',
      path: '/api/v1/non-existent-route',
    });
    expect(typeof response.body.timestamp).toBe('string');
    expect(typeof response.body.requestId).toBe('string');
  });

  afterEach(async () => {
    await app.close();
  });
});
