import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  type RefreshTokenRepository,
} from '../../domain/repositories/refresh-token.repository.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../ports/token-service.port.js';

@Injectable()
export class RefreshTokenUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: RefreshTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
  ) {}

  async execute(rawRefreshToken: string) {
    try {
      await this.tokenService.verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'رمز التجديد غير صالح أو منتهي الصلاحية',
        401,
      );
    }

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const existing = await this.refreshTokens.findByHash(tokenHash);

    if (
      !existing ||
      existing.revokedAt !== null ||
      existing.expiresAt.getTime() <= Date.now()
    ) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'رمز التجديد غير صالح أو تم إبطاله',
        401,
      );
    }

    const user = await this.users.findById(existing.userId);
    if (!user || !user.isActive) {
      await this.refreshTokens.revokeAllForUser(existing.userId);
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'الحساب غير متاح أو معطّل',
        401,
      );
    }

    const tokenPair = await this.tokenService.issueTokenPair({
      sub: user.id,
      username: user.username,
      roles: user.roles.map((r) => r.code),
      permissions: user.permissions,
    });

    const newRecord = await this.refreshTokens.create({
      userId: user.id,
      tokenHash: tokenPair.refreshTokenHash,
      expiresAt: tokenPair.refreshExpiresAt,
    });

    await this.refreshTokens.revokeById(existing.id, newRecord.id);

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: tokenPair.refreshToken,
      user: user.toPublicProfile(),
    };
  }
}
