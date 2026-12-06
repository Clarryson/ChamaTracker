import type { DatabaseHealthStatus } from '../../prisma/prisma.service.js';

export interface HealthResponseDto {
  status: 'ok';
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface DatabaseHealthResponseDto {
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  database: DatabaseHealthStatus;
}
