import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import type {
  AccessTokenPayload,
  GeneratedTokenPair,
  TokenService,
} from '../../application/ports/token-service.port.js';

const DEFAULT_REFRESH_DAYS = 7;

@Injectable()
export class JwtTokenService implements TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessExpiresIn: string;
  private readonly refreshExpiresIn: string;

  constructor(
    private readonly jwtService: JwtService,
    config: ConfigService,
  ) {
    this.accessSecret =
      config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret-change-me';
    this.refreshSecret =
      config.get<string>('JWT_REFRESH_SECRET') ??
      'dev-refresh-secret-change-me';
    this.accessExpiresIn = config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    this.refreshExpiresIn =
      config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? `${DEFAULT_REFRESH_DAYS}d`;
  }

  async issueTokenPair(
    payload: AccessTokenPayload,
  ): Promise<GeneratedTokenPair> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: this.accessExpiresIn as `${number}m`,
      }),
      this.jwtService.signAsync(
        { sub: payload.sub, type: 'refresh' },
        {
          secret: this.refreshSecret,
          expiresIn: this.refreshExpiresIn as `${number}d`,
        },
      ),
    ]);

    const decoded = this.jwtService.decode<{ exp?: number }>(refreshToken);
    const refreshExpiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + DEFAULT_REFRESH_DAYS * 24 * 60 * 60 * 1000);

    return {
      accessToken,
      refreshToken,
      refreshTokenHash: this.hashToken(refreshToken),
      refreshExpiresAt,
    };
  }

  verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    return this.jwtService.verifyAsync<AccessTokenPayload>(token, {
      secret: this.accessSecret,
    });
  }

  verifyRefreshToken(token: string): Promise<{ sub: string }> {
    return this.jwtService.verifyAsync<{ sub: string }>(token, {
      secret: this.refreshSecret,
    });
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }
}
