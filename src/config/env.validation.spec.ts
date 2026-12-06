import {
  inferDatabaseSslDefault,
  resolveNestLogLevels,
  validateEnv,
} from './env.validation.js';

describe('validateEnv', () => {
  it('applies safe non-secret defaults in development', () => {
    const validated = validateEnv({});

    expect(validated).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      API_PREFIX: 'api/v1',
      LOG_LEVEL: 'debug',
      LOG_FORMAT: 'pretty',
      DATABASE_URL: undefined,
      DIRECT_URL: undefined,
      DATABASE_SSL: undefined,
      DATABASE_SSL_REJECT_UNAUTHORIZED: true,
      DATABASE_SSL_CA_PATH: undefined,
      DATABASE_POOL_MAX: 10,
      JWT_ACCESS_SECRET: undefined,
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_SECRET: undefined,
      JWT_REFRESH_EXPIRES_IN: '7d',
      SUPABASE_ENABLED: false,
      SUPABASE_URL: undefined,
      SUPABASE_ANON_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      SUPABASE_JWT_SECRET: undefined,
    });
  });

  it('normalizes slashes in API_PREFIX and selects json logging in production', () => {
    const validated = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      API_PREFIX: '/api/v1/',
      DATABASE_URL:
        'postgresql://postgres.ref:strongpass@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true',
      DIRECT_URL:
        'postgresql://postgres:strongpass@db.ref.supabase.co:5432/postgres',
      DATABASE_POOL_MAX: '15',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
    });

    expect(validated.PORT).toBe(8080);
    expect(validated.API_PREFIX).toBe('api/v1');
    expect(validated.LOG_LEVEL).toBe('log');
    expect(validated.LOG_FORMAT).toBe('json');
    expect(validated.DATABASE_POOL_MAX).toBe(15);
  });

  it('infers SSL enabled for remote/Supabase hosts and disabled for localhost', () => {
    expect(
      inferDatabaseSslDefault(
        'postgresql://postgres.hqfpgicsckebnhlfyqih:pw@aws-1-eu-west-1.pooler.supabase.com:6543/postgres',
      ),
    ).toBe(true);
    expect(
      inferDatabaseSslDefault(
        'postgresql://postgres:pw@localhost:5432/chamatracker',
      ),
    ).toBe(false);
    expect(
      inferDatabaseSslDefault(
        'postgresql://postgres:pw@localhost:5432/chamatracker?sslmode=require',
      ),
    ).toBe(true);
    expect(
      inferDatabaseSslDefault(
        'postgresql://postgres:pw@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=disable',
      ),
    ).toBe(false);
  });

  it('fails safely in production when required secrets or database url are missing without leaking values', () => {
    const leakedSecret = 'short-secret-value-do-not-print';

    try {
      validateEnv({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: leakedSecret,
      });
      expect.unreachable('Expected validateEnv to throw');
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('DATABASE_URL is required in production');
      expect(message).toContain('JWT_ACCESS_SECRET must be at least 32 characters');
      expect(message).toContain('JWT_REFRESH_SECRET is required in production');
      expect(message).not.toContain(leakedSecret);
    }
  });

  it('rejects identical access and refresh secrets, invalid durations, and partial Supabase config', () => {
    const sharedSecret = 'x'.repeat(32);

    expect(() =>
      validateEnv({
        JWT_ACCESS_SECRET: sharedSecret,
        JWT_REFRESH_SECRET: sharedSecret,
        JWT_ACCESS_EXPIRES_IN: 'invalid',
        SUPABASE_ENABLED: 'true',
      }),
    ).toThrow(/JWT_REFRESH_SECRET must be distinct/);

    expect(() =>
      validateEnv({
        SUPABASE_ANON_KEY: 'anon-key-without-url',
      }),
    ).toThrow(/SUPABASE_URL is required/);
  });

  it('resolves cumulative Nest log levels', () => {
    expect(resolveNestLogLevels('warn')).toEqual(['fatal', 'error', 'warn']);
    expect(resolveNestLogLevels('debug')).toEqual([
      'fatal',
      'error',
      'warn',
      'log',
      'debug',
    ]);
  });
});
