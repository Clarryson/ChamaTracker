import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { AppConfigService } from './app-config.service.js';
import { validateEnv } from './env.validation.js';

describe('AppConfigService', () => {
  it('exposes typed configuration getters via @nestjs/config', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          validate: () =>
            validateEnv({
              NODE_ENV: 'test',
              PORT: '4100',
              API_PREFIX: 'api/v1',
              LOG_LEVEL: 'warn',
              LOG_FORMAT: 'json',
              JWT_ACCESS_EXPIRES_IN: '15m',
              JWT_REFRESH_EXPIRES_IN: '7d',
            }),
        }),
      ],
      providers: [AppConfigService],
    }).compile();

    const config = module.get(AppConfigService);

    expect(config.nodeEnv).toBe('test');
    expect(config.isTest).toBe(true);
    expect(config.port).toBe(4100);
    expect(config.apiPrefix).toBe('api/v1');
    expect(config.jwt.accessExpiresIn).toBe('15m');
    expect(config.jwt.refreshExpiresIn).toBe('7d');
    expect(config.supabase.enabled).toBe(false);
    expect(config.logging.level).toBe('warn');
    expect(config.logging.format).toBe('json');
    expect(config.logging.nestLogLevels).toEqual(['fatal', 'error', 'warn']);
  });
});
