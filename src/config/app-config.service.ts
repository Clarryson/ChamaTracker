import { Injectable, type LogLevel } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AppLogFormat,
  type AppLogLevel,
  type NodeEnvironment,
  type ValidatedEnv,
  inferDatabaseSslDefault,
  resolveNestLogLevels,
} from './env.validation.js';

export interface DatabaseConfig {
  url: string | undefined;
  directUrl: string | undefined;
  ssl: boolean;
  sslRejectUnauthorized: boolean;
  sslCaPath: string | undefined;
  poolMax: number;
}

export interface JwtConfig {
  accessSecret: string | undefined;
  accessExpiresIn: string;
  refreshSecret: string | undefined;
  refreshExpiresIn: string;
}

export interface SupabaseConfig {
  enabled: boolean;
  url: string | undefined;
  anonKey: string | undefined;
  serviceRoleKey: string | undefined;
  jwtSecret: string | undefined;
}

export interface LoggingConfig {
  level: AppLogLevel;
  format: AppLogFormat;
  nestLogLevels: LogLevel[];
}

@Injectable()
export class AppConfigService {
  constructor(
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {}

  get nodeEnv(): NodeEnvironment {
    return this.configService.get('NODE_ENV', { infer: true });
  }

  get port(): number {
    return this.configService.get('PORT', { infer: true });
  }

  get apiPrefix(): string {
    return this.configService.get('API_PREFIX', { infer: true });
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  get isTest(): boolean {
    return this.nodeEnv === 'test';
  }

  get database(): DatabaseConfig {
    const url = this.configService.get('DATABASE_URL', { infer: true });
    const explicitSsl = this.configService.get('DATABASE_SSL', { infer: true });

    return {
      url,
      directUrl: this.configService.get('DIRECT_URL', { infer: true }),
      ssl: explicitSsl ?? inferDatabaseSslDefault(url),
      sslRejectUnauthorized: this.configService.get(
        'DATABASE_SSL_REJECT_UNAUTHORIZED',
        { infer: true },
      ),
      sslCaPath: this.configService.get('DATABASE_SSL_CA_PATH', {
        infer: true,
      }),
      poolMax: this.configService.get('DATABASE_POOL_MAX', { infer: true }),
    };
  }

  get jwt(): JwtConfig {
    return {
      accessSecret: this.configService.get('JWT_ACCESS_SECRET', {
        infer: true,
      }),
      accessExpiresIn: this.configService.get('JWT_ACCESS_EXPIRES_IN', {
        infer: true,
      }),
      refreshSecret: this.configService.get('JWT_REFRESH_SECRET', {
        infer: true,
      }),
      refreshExpiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN', {
        infer: true,
      }),
    };
  }

  get supabase(): SupabaseConfig {
    return {
      enabled: this.configService.get('SUPABASE_ENABLED', { infer: true }),
      url: this.configService.get('SUPABASE_URL', { infer: true }),
      anonKey: this.configService.get('SUPABASE_ANON_KEY', { infer: true }),
      serviceRoleKey: this.configService.get('SUPABASE_SERVICE_ROLE_KEY', {
        infer: true,
      }),
      jwtSecret: this.configService.get('SUPABASE_JWT_SECRET', { infer: true }),
    };
  }

  get logging(): LoggingConfig {
    const level = this.configService.get('LOG_LEVEL', { infer: true });
    return {
      level,
      format: this.configService.get('LOG_FORMAT', { infer: true }),
      nestLogLevels: resolveNestLogLevels(level),
    };
  }
}
