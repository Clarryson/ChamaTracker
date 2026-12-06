import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../../config/app-config.service.js';
import type { ChamaRoleType } from '../constants/roles.constants.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles?: ChamaRoleType[];
  groupId?: string | null;
  membershipId?: string | null;
  type?: string;
}

const DEV_FALLBACK_ACCESS_SECRET =
  'chama-tracker-dev-access-secret-do-not-use-in-prod';

/**
 * Global JWT authentication guard.
 * Allows `@Public()` routes immediately and verifies Bearer JWT tokens on protected routes.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly jwtService?: JwtService,
    @Optional() private readonly configService?: AppConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user) {
      return true;
    }

    const authHeader = request.headers?.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ') || !this.jwtService) {
      throw new UnauthorizedException('Authentication required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const secret =
      this.configService?.jwt.accessSecret || DEV_FALLBACK_ACCESS_SECRET;

    try {
      const payload = this.jwtService.verify<AccessTokenPayload>(token, {
        secret,
      });

      if (!payload.sub || (payload.type && payload.type !== 'access')) {
        throw new UnauthorizedException('Invalid access token');
      }

      request.user = {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles ?? [],
        groupId: payload.groupId ?? null,
        membershipId: payload.membershipId ?? null,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
