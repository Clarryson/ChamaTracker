import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import type { AccessTokenPayload } from '../../common/index.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { Prisma, UserStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import {
  type EffectiveGroupRole,
  GroupAccessService,
} from '../roles/group-access.service.js';
import type { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { RegisteredUserDto } from './dto/register-response.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';

const BCRYPT_SALT_ROUNDS = 12;
const DEV_FALLBACK_ACCESS_SECRET =
  'chama-tracker-dev-access-secret-do-not-use-in-prod';
const DEV_FALLBACK_REFRESH_SECRET =
  'chama-tracker-dev-refresh-secret-do-not-use-in-prod';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  status: true,
  isEmailVerified: true,
  isPhoneVerified: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export interface AuthUserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  role: EffectiveGroupRole | null;
  groupId: string | null;
  status: UserStatus;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUserProfile;
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly jwtService?: JwtService,
    @Optional() private readonly configService?: AppConfigService,
    @Optional() private readonly groupAccess?: GroupAccessService,
    @Optional() private readonly auditLogs?: AuditLogsService,
  ) {}

  private get accessSecret(): string {
    return (
      this.configService?.jwt.accessSecret || DEV_FALLBACK_ACCESS_SECRET
    );
  }

  private get refreshSecret(): string {
    return (
      this.configService?.jwt.refreshSecret || DEV_FALLBACK_REFRESH_SECRET
    );
  }

  private signAccessToken(payload: AccessTokenPayload): string {
    if (!this.jwtService) {
      throw new Error('JwtService is not configured');
    }
    const expiresIn = this.configService?.jwt.accessExpiresIn || '15m';
    return this.jwtService.sign(
      { ...payload, type: 'access' },
      {
        secret: this.accessSecret,
        expiresIn: expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );
  }

  private async buildUserProfile(user: RegisteredUserDto): Promise<AuthUserProfile> {
    const activeMembership = this.groupAccess
      ? await this.groupAccess.getActiveMembershipForUser(user.id)
      : null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      status: user.status,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      role: activeMembership?.role ?? null,
      groupId: activeMembership?.groupId ?? null,
    };
  }

  /** Registers a new user account with a bcrypt-hashed password and safe response projection. */
  async register(dto: RegisterDto): Promise<RegisteredUserDto> {
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();
    const phoneNumber = dto.phoneNumber?.trim() || null;

    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ email }, ...(phoneNumber ? [{ phoneNumber }] : [])],
      },
      select: {
        email: true,
        phoneNumber: true,
      },
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      if (phoneNumber && existingUser.phoneNumber === phoneNumber) {
        throw new ConflictException(
          'An account with this phone number already exists',
        );
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    try {
      const created = await this.prisma.user.create({
        data: {
          fullName,
          email,
          phoneNumber,
          passwordHash,
          status: UserStatus.PENDING_VERIFICATION,
        },
        select: SAFE_USER_SELECT,
      });

      await this.auditLogs?.log({
        userId: created.id,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: created.id,
        category: 'ACCOUNT',
        description: `Registered account for ${created.email}`,
      });

      return created;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = Array.isArray(error.meta?.target)
          ? error.meta.target.map(String)
          : [];

        if (target.some((field) => field.includes('phone'))) {
          throw new ConflictException(
            'An account with this phone number already exists',
          );
        }
        throw new ConflictException(
          'An account with this email already exists',
        );
      }

      throw error;
    }
  }

  /** Authenticates user credentials and issues JWT access + refresh tokens. */
  async login(dto: LoginDto): Promise<LoginResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (
      user.status === UserStatus.SUSPENDED ||
      user.status === UserStatus.DEACTIVATED
    ) {
      throw new ForbiddenException('Your account is not active');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    const activeMembership = this.groupAccess
      ? await this.groupAccess.getActiveMembershipForUser(user.id)
      : null;

    const accessToken = this.signAccessToken({
      sub: user.id,
      email: user.email,
      roles: activeMembership ? [activeMembership.role] : [],
      groupId: activeMembership?.groupId ?? null,
      membershipId: activeMembership?.membershipId ?? null,
    });

    const rawRefreshToken = randomBytes(48).toString('hex');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    await this.auditLogs?.log({
      userId: user.id,
      groupId: activeMembership?.groupId ?? null,
      action: 'USER_LOGGED_IN',
      entityType: 'User',
      entityId: user.id,
      category: 'ACCOUNT',
      description: 'Signed in to Chama Tracker',
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        ...safeUser,
        role: activeMembership?.role ?? null,
        groupId: activeMembership?.groupId ?? null,
      },
    };
  }

  /** Rotates refresh token and issues a fresh access token. */
  async refresh(
    rawRefreshToken: string | undefined,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    });

    if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (
      stored.user.status === UserStatus.SUSPENDED ||
      stored.user.status === UserStatus.DEACTIVATED
    ) {
      throw new ForbiddenException('Your account is not active');
    }

    const activeMembership = this.groupAccess
      ? await this.groupAccess.getActiveMembershipForUser(stored.userId)
      : null;

    const newRawRefresh = randomBytes(48).toString('hex');

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: hashToken(newRawRefresh),
          expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        },
      }),
    ]);

    const accessToken = this.signAccessToken({
      sub: stored.user.id,
      email: stored.user.email,
      roles: activeMembership ? [activeMembership.role] : [],
      groupId: activeMembership?.groupId ?? null,
      membershipId: activeMembership?.membershipId ?? null,
    });

    return { accessToken, refreshToken: newRawRefresh };
  }

  /** Revokes the active refresh token (or all tokens for the user if no cookie is sent). */
  async logout(userId: string, rawRefreshToken?: string): Promise<void> {
    if (rawRefreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: {
          userId,
          tokenHash: hashToken(rawRefreshToken),
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }

  /** Returns the authenticated user's profile with current chama role and groupId. */
  async me(userId: string): Promise<AuthUserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.buildUserProfile(user);
  }

  /** Initiates password reset by creating a single-use hashed token. */
  async forgotPassword(
    dto: ForgotPasswordDto,
  ): Promise<{ message: string; resetToken?: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      return {
        message:
          'If an account with that email exists, password reset instructions have been sent.',
      };
    }

    const rawToken = randomBytes(32).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    return {
      message:
        'If an account with that email exists, password reset instructions have been sent.',
      ...(this.configService?.isProduction ? {} : { resetToken: rawToken }),
    };
  }

  /** Completes password reset using a valid, unexpired token. */
  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = hashToken(dto.token.trim());
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await this.auditLogs?.log({
      userId: stored.userId,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: stored.userId,
      category: 'ACCOUNT',
      description: 'Completed password reset',
    });

    return { message: 'Password has been reset successfully' };
  }
}
