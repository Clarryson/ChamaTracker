import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import {
  AuthGuard,
  CorrelationIdMiddleware,
  HttpExceptionFilter,
  RolesGuard,
} from './common/index.js';
import { AppConfigModule } from './config/app-config.module.js';
import { HealthModule } from './health/health.module.js';
import { AnnouncementsModule } from './modules/announcements/announcements.module.js';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ContributionsModule } from './modules/contributions/contributions.module.js';
import { GroupsModule } from './modules/groups/groups.module.js';
import { LoansModule } from './modules/loans/loans.module.js';
import { MeetingsModule } from './modules/meetings/meetings.module.js';
import { MembershipsModule } from './modules/memberships/memberships.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { RepaymentsModule } from './modules/repayments/repayments.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    HealthModule,
    RolesModule,
    AuditLogsModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    GroupsModule,
    MembershipsModule,
    ContributionsModule,
    LoansModule,
    RepaymentsModule,
    MeetingsModule,
    AnnouncementsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('{*path}');
  }
}
