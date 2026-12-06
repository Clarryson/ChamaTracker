import { existsSync } from 'node:fs';
import type { LogLevel } from '@nestjs/common';

export type NodeEnvironment = 'development' | 'test' | 'production';
export type AppLogLevel =
  | 'fatal'
  | 'error'
  | 'warn'
  | 'log'
  | 'debug'
  | 'verbose';
export type AppLogFormat = 'pretty' | 'json';

export interface ValidatedEnv {
  NODE_ENV: NodeEnvironment;
  PORT: number;
  API_PREFIX: string;
  LOG_LEVEL: AppLogLevel;
  LOG_FORMAT: AppLogFormat;
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  DATABASE_SSL?: boolean;
  DATABASE_SSL_REJECT_UNAUTHORIZED: boolean;
  DATABASE_SSL_CA_PATH?: string;
  DATABASE_POOL_MAX: number;
  JWT_ACCESS_SECRET?: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_SECRET?: string;
  JWT_REFRESH_EXPIRES_IN: string;
  SUPABASE_ENABLED: boolean;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
}

const VALID_NODE_ENVS = new Set<NodeEnvironment>([
  'development',
  'test',
  'production',
]);

const LOG_LEVEL_ORDER: readonly AppLogLevel[] = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
];

const VALID_LOG_FORMATS = new Set<AppLogFormat>(['pretty', 'json']);
const DURATION_PATTERN = /^\d+(ms|s|m|h|d)$/;
const PLACEHOLDER_FRAGMENTS = [
  'replace-with',
  'change-me',
  'changeme',
  'your-secret',
  'your-db-password',
  'example',
];

function trimOptional(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isPostgresUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:') &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_FRAGMENTS.some((fragment) => lower.includes(fragment));
}

function parseBooleanFlag(
  raw: string | undefined,
  defaultValue: boolean,
  varName: string,
  errors: string[],
): boolean {
  if (raw === undefined) {
    return defaultValue;
  }
  const normalized = raw.toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  errors.push(`${varName} must be "true" or "false"`);
  return defaultValue;
}

function parseOptionalBooleanFlag(
  raw: string | undefined,
  varName: string,
  errors: string[],
): boolean | undefined {
  if (raw === undefined) {
    return undefined;
  }
  return parseBooleanFlag(raw, false, varName, errors);
}

/** Infers whether SSL should default on for a given PostgreSQL URL (true for remote/Supabase hosts). */
export function inferDatabaseSslDefault(databaseUrl?: string): boolean {
  if (!databaseUrl) {
    return false;
  }
  try {
    const parsed = new URL(databaseUrl);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (sslMode === 'disable') {
      return false;
    }
    if (sslMode) {
      return true;
    }
    const host = parsed.hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '::1';
  } catch {
    return false;
  }
}

export function resolveNestLogLevels(level: AppLogLevel): LogLevel[] {
  const index = LOG_LEVEL_ORDER.indexOf(level);
  if (index === -1) {
    return ['fatal', 'error', 'warn', 'log'];
  }
  return LOG_LEVEL_ORDER.slice(0, index + 1);
}

/**
 * Validates raw environment variables without ever including secret values in error messages.
 */
export function validateEnv(rawEnv: Record<string, unknown>): ValidatedEnv {
  const errors: string[] = [];

  const rawNodeEnv = trimOptional(rawEnv.NODE_ENV) ?? 'development';
  const nodeEnv: NodeEnvironment = VALID_NODE_ENVS.has(
    rawNodeEnv as NodeEnvironment,
  )
    ? (rawNodeEnv as NodeEnvironment)
    : 'development';
  if (!VALID_NODE_ENVS.has(rawNodeEnv as NodeEnvironment)) {
    errors.push('NODE_ENV must be one of: development, test, production');
  }

  const isProd = nodeEnv === 'production';

  const rawPort = trimOptional(rawEnv.PORT) ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be an integer between 1 and 65535');
  }

  const rawPrefix = (trimOptional(rawEnv.API_PREFIX) ?? 'api/v1').replace(
    /^\/+|\/+$/g,
    '',
  );
  if (rawPrefix.length === 0) {
    errors.push('API_PREFIX must be a non-empty route prefix');
  }

  const defaultLogLevel: AppLogLevel =
    nodeEnv === 'production' ? 'log' : nodeEnv === 'test' ? 'warn' : 'debug';
  const rawLogLevel = trimOptional(rawEnv.LOG_LEVEL) ?? defaultLogLevel;
  const logLevel: AppLogLevel = LOG_LEVEL_ORDER.includes(
    rawLogLevel as AppLogLevel,
  )
    ? (rawLogLevel as AppLogLevel)
    : defaultLogLevel;
  if (!LOG_LEVEL_ORDER.includes(rawLogLevel as AppLogLevel)) {
    errors.push(`LOG_LEVEL must be one of: ${LOG_LEVEL_ORDER.join(', ')}`);
  }

  const defaultLogFormat: AppLogFormat = isProd ? 'json' : 'pretty';
  const rawLogFormat = trimOptional(rawEnv.LOG_FORMAT) ?? defaultLogFormat;
  const logFormat: AppLogFormat = VALID_LOG_FORMATS.has(
    rawLogFormat as AppLogFormat,
  )
    ? (rawLogFormat as AppLogFormat)
    : defaultLogFormat;
  if (!VALID_LOG_FORMATS.has(rawLogFormat as AppLogFormat)) {
    errors.push('LOG_FORMAT must be one of: pretty, json');
  }

  const databaseUrl = trimOptional(rawEnv.DATABASE_URL);
  if (isProd && !databaseUrl) {
    errors.push('DATABASE_URL is required in production');
  } else if (databaseUrl) {
    if (!isPostgresUrl(databaseUrl)) {
      errors.push('DATABASE_URL must be a valid postgres:// or postgresql:// URL');
    } else if (isProd && looksLikePlaceholder(databaseUrl)) {
      errors.push('DATABASE_URL must not use a placeholder value in production');
    }
  }

  const directUrl = trimOptional(rawEnv.DIRECT_URL);
  if (directUrl) {
    if (!isPostgresUrl(directUrl)) {
      errors.push('DIRECT_URL must be a valid postgres:// or postgresql:// URL');
    } else if (isProd && looksLikePlaceholder(directUrl)) {
      errors.push('DIRECT_URL must not use a placeholder value in production');
    }
  }

  const databaseSsl = parseOptionalBooleanFlag(
    trimOptional(rawEnv.DATABASE_SSL),
    'DATABASE_SSL',
    errors,
  );
  const databaseSslRejectUnauthorized = parseBooleanFlag(
    trimOptional(rawEnv.DATABASE_SSL_REJECT_UNAUTHORIZED),
    true,
    'DATABASE_SSL_REJECT_UNAUTHORIZED',
    errors,
  );
  const databaseSslCaPath = trimOptional(rawEnv.DATABASE_SSL_CA_PATH);
  if (databaseSslCaPath && !existsSync(databaseSslCaPath)) {
    errors.push('DATABASE_SSL_CA_PATH points to a file that does not exist');
  }

  const rawPoolMax = trimOptional(rawEnv.DATABASE_POOL_MAX) ?? '10';
  const databasePoolMax = Number(rawPoolMax);
  if (
    !Number.isInteger(databasePoolMax) ||
    databasePoolMax < 1 ||
    databasePoolMax > 100
  ) {
    errors.push('DATABASE_POOL_MAX must be an integer between 1 and 100');
  }

  const jwtAccessSecret = trimOptional(rawEnv.JWT_ACCESS_SECRET);
  const jwtRefreshSecret = trimOptional(rawEnv.JWT_REFRESH_SECRET);
  const minSecretLength = isProd ? 32 : 16;

  if (isProd && !jwtAccessSecret) {
    errors.push('JWT_ACCESS_SECRET is required in production');
  } else if (jwtAccessSecret) {
    if (jwtAccessSecret.length < minSecretLength) {
      errors.push(
        `JWT_ACCESS_SECRET must be at least ${minSecretLength} characters`,
      );
    } else if (isProd && looksLikePlaceholder(jwtAccessSecret)) {
      errors.push(
        'JWT_ACCESS_SECRET must not use a placeholder value in production',
      );
    }
  }

  if (isProd && !jwtRefreshSecret) {
    errors.push('JWT_REFRESH_SECRET is required in production');
  } else if (jwtRefreshSecret) {
    if (jwtRefreshSecret.length < minSecretLength) {
      errors.push(
        `JWT_REFRESH_SECRET must be at least ${minSecretLength} characters`,
      );
    } else if (isProd && looksLikePlaceholder(jwtRefreshSecret)) {
      errors.push(
        'JWT_REFRESH_SECRET must not use a placeholder value in production',
      );
    }
  }

  if (
    jwtAccessSecret &&
    jwtRefreshSecret &&
    jwtAccessSecret === jwtRefreshSecret
  ) {
    errors.push('JWT_REFRESH_SECRET must be distinct from JWT_ACCESS_SECRET');
  }

  const jwtAccessExpiresIn =
    trimOptional(rawEnv.JWT_ACCESS_EXPIRES_IN) ?? '15m';
  if (!DURATION_PATTERN.test(jwtAccessExpiresIn)) {
    errors.push(
      'JWT_ACCESS_EXPIRES_IN must match <number><ms|s|m|h|d> (e.g. 15m)',
    );
  }

  const jwtRefreshExpiresIn =
    trimOptional(rawEnv.JWT_REFRESH_EXPIRES_IN) ?? '7d';
  if (!DURATION_PATTERN.test(jwtRefreshExpiresIn)) {
    errors.push(
      'JWT_REFRESH_EXPIRES_IN must match <number><ms|s|m|h|d> (e.g. 7d)',
    );
  }

  const supabaseEnabled = parseBooleanFlag(
    trimOptional(rawEnv.SUPABASE_ENABLED),
    false,
    'SUPABASE_ENABLED',
    errors,
  );
  const supabaseUrl = trimOptional(rawEnv.SUPABASE_URL);
  const supabaseAnonKey = trimOptional(rawEnv.SUPABASE_ANON_KEY);
  const supabaseServiceRoleKey = trimOptional(rawEnv.SUPABASE_SERVICE_ROLE_KEY);
  const supabaseJwtSecret = trimOptional(rawEnv.SUPABASE_JWT_SECRET);

  if (supabaseUrl && !isHttpUrl(supabaseUrl)) {
    errors.push('SUPABASE_URL must be a valid http:// or https:// URL');
  }

  const anySupabaseKeyPresent = Boolean(
    supabaseAnonKey || supabaseServiceRoleKey || supabaseJwtSecret,
  );
  if (anySupabaseKeyPresent && !supabaseUrl) {
    errors.push(
      'SUPABASE_URL is required when any SUPABASE_* key or secret is configured',
    );
  }

  if (supabaseEnabled) {
    if (!supabaseUrl) {
      errors.push('SUPABASE_URL is required when SUPABASE_ENABLED=true');
    }
    if (!supabaseAnonKey) {
      errors.push('SUPABASE_ANON_KEY is required when SUPABASE_ENABLED=true');
    }
    if (!supabaseServiceRoleKey) {
      errors.push(
        'SUPABASE_SERVICE_ROLE_KEY is required when SUPABASE_ENABLED=true',
      );
    }
  }

  if (supabaseJwtSecret && supabaseJwtSecret.length < 32) {
    errors.push('SUPABASE_JWT_SECRET must be at least 32 characters when set');
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    API_PREFIX: rawPrefix,
    LOG_LEVEL: logLevel,
    LOG_FORMAT: logFormat,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    DATABASE_SSL: databaseSsl,
    DATABASE_SSL_REJECT_UNAUTHORIZED: databaseSslRejectUnauthorized,
    DATABASE_SSL_CA_PATH: databaseSslCaPath,
    DATABASE_POOL_MAX: databasePoolMax,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_ACCESS_EXPIRES_IN: jwtAccessExpiresIn,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_REFRESH_EXPIRES_IN: jwtRefreshExpiresIn,
    SUPABASE_ENABLED: supabaseEnabled,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_ANON_KEY: supabaseAnonKey,
    SUPABASE_SERVICE_ROLE_KEY: supabaseServiceRoleKey,
    SUPABASE_JWT_SECRET: supabaseJwtSecret,
  };
}
