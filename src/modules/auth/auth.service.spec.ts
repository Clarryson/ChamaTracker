import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { Prisma, UserStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService (registration)', () => {
  let authService: AuthService;
  let findFirstMock: ReturnType<typeof vi.fn>;
  let createMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findFirstMock = vi.fn();
    createMock = vi.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findFirst: findFirstMock,
              create: createMock,
            },
          },
        },
      ],
    }).compile();

    authService = module.get(AuthService);
  });

  it('hashes password with bcrypt, persists normalized user, and returns safe fields without passwordHash', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    createMock.mockImplementationOnce(
      async (args: {
        data: {
          fullName: string;
          email: string;
          phoneNumber: string | null;
          passwordHash: string;
          status: UserStatus;
        };
        select: Record<string, boolean>;
      }) => {
        expect(args.select).not.toHaveProperty('passwordHash');
        expect(args.data.email).toBe('amina@chama.africa');
        expect(args.data.fullName).toBe('Amina Wanjiku');
        expect(args.data.phoneNumber).toBe('+254712345678');
        expect(args.data.passwordHash).not.toBe('StrongPass123!');
        await expect(
          bcrypt.compare('StrongPass123!', args.data.passwordHash),
        ).resolves.toBe(true);

        return {
          id: 'user-uuid-1',
          fullName: args.data.fullName,
          email: args.data.email,
          phoneNumber: args.data.phoneNumber,
          status: args.data.status,
          isEmailVerified: false,
          isPhoneVerified: false,
          createdAt: new Date('2026-12-06T05:30:00Z'),
          updatedAt: new Date('2026-12-06T05:30:00Z'),
        };
      },
    );

    const result = await authService.register({
      fullName: '  Amina Wanjiku  ',
      email: 'AMINA@CHAMA.AFRICA',
      phoneNumber: '+254712345678',
      password: 'StrongPass123!',
    });

    expect(result).toMatchObject({
      id: 'user-uuid-1',
      fullName: 'Amina Wanjiku',
      email: 'amina@chama.africa',
      phoneNumber: '+254712345678',
      status: UserStatus.PENDING_VERIFICATION,
      isEmailVerified: false,
      isPhoneVerified: false,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('allows registration without phoneNumber (persists null)', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    createMock.mockResolvedValueOnce({
      id: 'user-uuid-2',
      fullName: 'Brian Otieno',
      email: 'brian@chama.africa',
      phoneNumber: null,
      status: UserStatus.PENDING_VERIFICATION,
      isEmailVerified: false,
      isPhoneVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await authService.register({
      fullName: 'Brian Otieno',
      email: 'brian@chama.africa',
      password: 'StrongPass123!',
    });

    expect(findFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ email: 'brian@chama.africa' }] },
      }),
    );
    expect(result.phoneNumber).toBeNull();
  });

  it('throws ConflictException when email already exists', async () => {
    findFirstMock.mockResolvedValueOnce({
      email: 'amina@chama.africa',
      phoneNumber: '+254700000000',
    });

    await expect(
      authService.register({
        fullName: 'Amina Wanjiku',
        email: 'amina@chama.africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      }),
    ).rejects.toThrow(new ConflictException('An account with this email already exists'));

    expect(createMock).not.toHaveBeenCalled();
  });

  it('throws ConflictException when phoneNumber already exists', async () => {
    findFirstMock.mockResolvedValueOnce({
      email: 'other@chama.africa',
      phoneNumber: '+254712345678',
    });

    await expect(
      authService.register({
        fullName: 'Amina Wanjiku',
        email: 'amina@chama.africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      }),
    ).rejects.toThrow(
      new ConflictException('An account with this phone number already exists'),
    );

    expect(createMock).not.toHaveBeenCalled();
  });

  it('handles concurrent Prisma P2002 unique constraint race conditions safely', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    createMock.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.10.1',
        meta: { target: ['phone_number'] },
      }),
    );

    await expect(
      authService.register({
        fullName: 'Amina Wanjiku',
        email: 'amina@chama.africa',
        phoneNumber: '+254712345678',
        password: 'StrongPass123!',
      }),
    ).rejects.toThrow(
      new ConflictException('An account with this phone number already exists'),
    );
  });
});
