import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationPolicyService } from './authorization-policy.service.js';
import { GroupAccessService } from './group-access.service.js';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [AuthorizationPolicyService, GroupAccessService],
  exports: [AuthorizationPolicyService, GroupAccessService],
})
export class RolesModule {}
