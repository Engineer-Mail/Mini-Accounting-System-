import { describe, expect, it, vi } from 'vitest';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { DomainError, ErrorCode } from '../../shared/domain/errors/domain.error.js';
import { LoginUseCase } from './application/use-cases/login.use-case.js';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token.use-case.js';
import { CreateUserUseCase } from './application/use-cases/users.use-cases.js';
import { UserEntity } from './domain/entities/user.entity.js';
import { PermissionsGuard } from './presentation/guards/permissions.guard.js';

function makeUser(overrides: Partial<UserEntity> = {}): UserEntity {
  return new UserEntity(
    overrides.id ?? '11111111-1111-4111-8111-111111111111',
    overrides.username ?? 'admin',
    overrides.passwordHash ?? 'hashed-password',
    overrides.displayName ?? 'مدير النظام',
    overrides.isActive ?? true,
    null,
    overrides.roles ?? [{ id: 'r1', code: 'SYSTEM_ADMIN', name: 'مدير النظام' }],
    overrides.permissions ?? ['users.view'],
    new Date(),
    new Date(),
  );
}

describe('Identity Module', () => {
  it('logs in an active user and stores refresh token hash', async () => {
    const user = makeUser();
    const users = {
      findByUsername: vi.fn().mockResolvedValue(user),
      recordLastLogin: vi.fn().mockResolvedValue(undefined),
    };
    const refreshTokens = {
      create: vi.fn().mockResolvedValue({ id: 'rt-1' }),
    };
    const hasher = {
      verify: vi.fn().mockResolvedValue(true),
    };
    const tokenService = {
      issueTokenPair: vi.fn().mockResolvedValue({
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        refreshTokenHash: 'hash-1',
        refreshExpiresAt: new Date(Date.now() + 60_000),
      }),
    };
    const audit = { write: vi.fn().mockResolvedValue(undefined) };

    const useCase = new LoginUseCase(
      users as never,
      refreshTokens as never,
      hasher as never,
      tokenService as never,
      audit,
    );

    const result = await useCase.execute({
      username: 'admin',
      password: 'secret',
    });

    expect(result.accessToken).toBe('access-1');
    expect(result.refreshToken).toBe('refresh-1');
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(refreshTokens.create).toHaveBeenCalledWith(
      expect.objectContaining({ tokenHash: 'hash-1' }),
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'LOGIN_SUCCEEDED' }),
    );
  });

  it('rejects disabled user login (AL-022)', async () => {
    const disabled = makeUser({ isActive: false });
    const useCase = new LoginUseCase(
      { findByUsername: vi.fn().mockResolvedValue(disabled) } as never,
      {} as never,
      {} as never,
      {} as never,
      { write: vi.fn().mockResolvedValue(undefined) },
    );

    await expect(
      useCase.execute({ username: 'admin', password: 'secret' }),
    ).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED,
      statusCode: 403,
    });
  });

  it('rotates valid refresh token and revokes old token', async () => {
    const user = makeUser();
    const refreshTokens = {
      findByHash: vi.fn().mockResolvedValue({
        id: 'old-rt',
        userId: user.id,
        tokenHash: 'old-hash',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      }),
      create: vi.fn().mockResolvedValue({ id: 'new-rt' }),
      revokeById: vi.fn().mockResolvedValue(undefined),
      revokeAllForUser: vi.fn().mockResolvedValue(undefined),
    };
    const tokenService = {
      verifyRefreshToken: vi.fn().mockResolvedValue({ sub: user.id }),
      hashToken: vi.fn().mockReturnValue('old-hash'),
      issueTokenPair: vi.fn().mockResolvedValue({
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
        refreshTokenHash: 'hash-2',
        refreshExpiresAt: new Date(Date.now() + 60_000),
      }),
    };

    const useCase = new RefreshTokenUseCase(
      { findById: vi.fn().mockResolvedValue(user) } as never,
      refreshTokens as never,
      tokenService as never,
    );

    const result = await useCase.execute('old-raw-token');
    expect(result.accessToken).toBe('access-2');
    expect(refreshTokens.revokeById).toHaveBeenCalledWith('old-rt', 'new-rt');
  });

  it('rejects duplicate username on create user', async () => {
    const useCase = new CreateUserUseCase(
      { findByUsername: vi.fn().mockResolvedValue(makeUser()) } as never,
      {} as never,
      {} as never,
      { write: vi.fn() },
    );

    await expect(
      useCase.execute({
        username: 'admin',
        password: 'StrongPassword1',
        displayName: 'Duplicate',
        actorUserId: 'actor-1',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.DUPLICATE_USERNAME,
      statusCode: 409,
    });
  });

  it('denies access when required permission is missing (AL-023)', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(false) // IS_PUBLIC_KEY
        .mockReturnValueOnce(['users.create']), // REQUIRED_PERMISSIONS_KEY
    } as unknown as Reflector;

    const guard = new PermissionsGuard(reflector);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: { permissions: ['users.view'] } }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(ctx)).toThrow(DomainError);
  });
});
