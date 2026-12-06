import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  DatabaseHealthResponseDto,
  HealthResponseDto,
} from './dto/health-response.dto.js';

@Injectable()
export class HealthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
  ) {}

  getHealth(): HealthResponseDto {
    return {
      status: 'ok',
      service: 'chamatracker-api',
      environment: this.config.nodeEnv,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  async getDatabaseHealth(): Promise<DatabaseHealthResponseDto> {
    const database = await this.prisma.checkDatabaseHealth();
    return {
      status: database.status === 'connected' ? 'ok' : 'degraded',
      service: 'chamatracker-api',
      timestamp: new Date().toISOString(),
      database,
    };
  }
}
