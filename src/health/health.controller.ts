import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/index.js';
import type {
  DatabaseHealthResponseDto,
  HealthResponseDto,
} from './dto/health-response.dto.js';
import { HealthService } from './health.service.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /** Return basic liveness metadata for the API process. */
  @Get()
  getHealth(): HealthResponseDto {
    return this.healthService.getHealth();
  }

  /** Verify PostgreSQL connectivity through Prisma without exposing credentials. */
  @Get('db')
  getDatabaseHealth(): Promise<DatabaseHealthResponseDto> {
    return this.healthService.getDatabaseHealth();
  }
}
