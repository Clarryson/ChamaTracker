import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationPolicyService } from './authorization-policy.service.js';

@Module({
  imports: [PrismaModule],
  providers: [AuthorizationPolicyService],
  exports: [AuthorizationPolicyService],
})
export class RolesModule {}
