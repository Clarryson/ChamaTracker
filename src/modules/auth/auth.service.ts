import { ConflictException, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Prisma, UserStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { RegisteredUserDto } from './dto/register-response.dto.js';

const BCRYPT_SALT_ROUNDS = 12;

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

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  /** Registers a new user account with a bcrypt-hashed password and safe response projection. */
  async register(dto: RegisterDto): Promise<RegisteredUserDto> {
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();
    const phoneNumber = dto.phoneNumber?.trim() || null;

    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email },
          ...(phoneNumber ? [{ phoneNumber }] : []),
        ],
      },
      select: {
        email: true,
        phoneNumber: true,
      },
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictException('An account with this email already exists');
      }
      if (phoneNumber && existingUser.phoneNumber === phoneNumber) {
        throw new ConflictException(
          'An account with this phone number already exists',
        );
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    try {
      return await this.prisma.user.create({
        data: {
          fullName,
          email,
          phoneNumber,
          passwordHash,
          status: UserStatus.PENDING_VERIFICATION,
        },
        select: SAFE_USER_SELECT,
      });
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
        throw new ConflictException('An account with this email already exists');
      }

      throw error;
    }
  }
}
