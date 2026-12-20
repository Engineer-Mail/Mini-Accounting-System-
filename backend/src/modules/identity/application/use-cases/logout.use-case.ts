import { Inject, Injectable } from '@nestjs/common';
import {
  REFRESH_TOKEN_REPOSITORY,
  type RefreshTokenRepository,
} from '../../domain/repositories/refresh-token.repository.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../ports/audit-writer.port.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../ports/token-service.port.js';

@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: RefreshTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    userId: string;
    refreshToken?: string;
    requestId?: string | null;
  }) {
    if (input.refreshToken) {
      const tokenHash = this.tokenService.hashToken(input.refreshToken);
      const record = await this.refreshTokens.findByHash(tokenHash);
      if (record && record.userId === input.userId && !record.revokedAt) {
        await this.refreshTokens.revokeById(record.id);
      }
    } else {
      await this.refreshTokens.revokeAllForUser(input.userId);
    }

    await this.audit.write({
      actorUserId: input.userId,
      action: 'LOGOUT',
      entityType: 'USER',
      entityId: input.userId,
      requestId: input.requestId ?? null,
    });

    return { loggedOut: true };
  }
}
