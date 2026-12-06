import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ChamaRole } from '../constants/roles.constants.js';
import { AuthGuard } from './auth.guard.js';
import { RolesGuard } from './roles.guard.js';

function createContext(user?: { id: string; roles: string[] }): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard & RolesGuard foundations', () => {
  it('AuthGuard allows @Public() routes and blocks unauthenticated protected routes', () => {
    const reflector = new Reflector();
    const guard = new AuthGuard(reflector);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce(true);
    expect(guard.canActivate(createContext())).toBe(true);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce(false);
    expect(() => guard.canActivate(createContext())).toThrow(
      UnauthorizedException,
    );
  });

  it('RolesGuard enforces @Roles() metadata when present', () => {
    const reflector = new Reflector();
    const guard = new RolesGuard(reflector);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce(undefined);
    expect(guard.canActivate(createContext())).toBe(true);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce([
      ChamaRole.TREASURER,
    ]);
    expect(() =>
      guard.canActivate(createContext({ id: 'u1', roles: [ChamaRole.MEMBER] })),
    ).toThrow(ForbiddenException);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValueOnce([
      ChamaRole.TREASURER,
    ]);
    expect(
      guard.canActivate(
        createContext({ id: 'u1', roles: [ChamaRole.TREASURER] }),
      ),
    ).toBe(true);
  });
});
