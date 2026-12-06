import { Test, TestingModule } from '@nestjs/testing';
import { UserStatus } from '../../generated/prisma/client.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  it('delegates registration to AuthService and wraps safe user data', async () => {
    const safeUser = {
      id: 'user-uuid-1',
      fullName: 'Amina Wanjiku',
      email: 'amina@chama.africa',
      phoneNumber: '+254712345678',
      status: UserStatus.PENDING_VERIFICATION,
      isEmailVerified: false,
      isPhoneVerified: false,
      createdAt: new Date('2026-12-06T05:30:00Z'),
      updatedAt: new Date('2026-12-06T05:30:00Z'),
    };
    const registerMock = vi.fn().mockResolvedValueOnce(safeUser);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: { register: registerMock },
        },
      ],
    }).compile();

    const controller = module.get(AuthController);
    const response = await controller.register({
      fullName: 'Amina Wanjiku',
      email: 'amina@chama.africa',
      phoneNumber: '+254712345678',
      password: 'StrongPass123!',
    });

    expect(response).toEqual({
      success: true,
      data: safeUser,
    });
    expect(response.data).not.toHaveProperty('passwordHash');
  });
});
