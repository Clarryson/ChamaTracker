import { readFileSync } from 'node:fs';
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool, type PoolConfig } from 'pg';
import {
  AppConfigService,
  type DatabaseConfig,
} from '../config/app-config.service.js';
import { PrismaClient } from '../generated/prisma/client.js';

export interface DatabaseHealthStatus {
  configured: boolean;
  status: 'connected' | 'not_configured' | 'error';
  sslEnabled: boolean;
  host?: string;
  port?: number;
  latencyMs?: number;
  error?: string;
}

function stripPgSslQueryParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('uselibpqcompat');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function extractSafeEndpoint(rawUrl?: string): {
  host?: string;
  port?: number;
} {
  if (!rawUrl) {
    return {};
  }
  try {
    const parsed = new URL(rawUrl);
    const port = parsed.port ? Number(parsed.port) : 5432;
    return {
      host: parsed.hostname,
      port: Number.isInteger(port) ? port : 5432,
    };
  } catch {
    return {};
  }
}

function sanitizeDatabaseError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : 'Database connection error';
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED_URL]');
}

/**
 * Builds `pg.Pool` configuration for Prisma 7 `@prisma/adapter-pg` with explicit SSL
 * and conservative pooling tuned for Supabase Supavisor transaction mode (port 6543).
 */
export function buildPgPoolConfig(dbConfig: DatabaseConfig): PoolConfig {
  const sslConfig: PoolConfig['ssl'] = dbConfig.ssl
    ? {
        rejectUnauthorized: dbConfig.sslRejectUnauthorized,
        ...(dbConfig.sslCaPath
          ? { ca: readFileSync(dbConfig.sslCaPath, 'utf8') }
          : {}),
      }
    : false;

  return {
    connectionString: dbConfig.url
      ? stripPgSslQueryParams(dbConfig.url)
      : undefined,
    ssl: sslConfig,
    max: dbConfig.poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly databaseConfigured: boolean;
  private readonly sslEnabled: boolean;
  private readonly safeEndpoint: { host?: string; port?: number };

  constructor(config: AppConfigService) {
    const dbConfig = config.database;
    const pool = new Pool(buildPgPoolConfig(dbConfig));
    const adapter = new PrismaPg(pool, {
      disposeExternalPool: true,
      onPoolError: (error) => {
        this.logger.error(
          `Unexpected PostgreSQL pool error: ${sanitizeDatabaseError(error)}`,
        );
      },
    });

    super({
      adapter,
      log: config.isDevelopment ? ['warn', 'error'] : ['error'],
    });

    this.databaseConfigured = Boolean(dbConfig.url);
    this.sslEnabled = dbConfig.ssl;
    this.safeEndpoint = extractSafeEndpoint(dbConfig.url);
  }

  get isDatabaseConfigured(): boolean {
    return this.databaseConfigured;
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseConfigured) {
      this.logger.warn(
        'DATABASE_URL is not configured; skipping initial PostgreSQL connection',
      );
      return;
    }

    await this.$connect();
    this.logger.log(
      `Connected to PostgreSQL (${this.safeEndpoint.host ?? 'unknown'}:${this.safeEndpoint.port ?? 5432}, ssl=${this.sslEnabled}) via Prisma 7 (@prisma/adapter-pg)`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /** Lightweight connectivity check for readiness probes once a database URL is set. */
  async ping(): Promise<boolean> {
    if (!this.databaseConfigured) {
      return false;
    }
    await this.$queryRaw`SELECT 1`;
    return true;
  }

  /** Checks PostgreSQL connectivity via Prisma without ever exposing credentials. */
  async checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
    if (!this.databaseConfigured) {
      return {
        configured: false,
        status: 'not_configured',
        sslEnabled: this.sslEnabled,
      };
    }

    const startedAt = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      return {
        configured: true,
        status: 'connected',
        sslEnabled: this.sslEnabled,
        ...this.safeEndpoint,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        configured: true,
        status: 'error',
        sslEnabled: this.sslEnabled,
        ...this.safeEndpoint,
        latencyMs: Date.now() - startedAt,
        error: sanitizeDatabaseError(error),
      };
    }
  }
}
