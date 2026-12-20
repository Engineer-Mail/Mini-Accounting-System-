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
  AUDIT_WRITER,
  type AuditWriter,
} from '../ports/audit-writer.port.js';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '../ports/password-hasher.port.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../ports/token-service.port.js';

export interface LoginCommand {
  username: string;
  password: string;
  requestId?: string | null;
}

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: RefreshTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(command: LoginCommand) {
    const username = command.username.trim();
    const user = await this.users.findByUsername(username);

    if (!user) {
      await this.audit.write({
        actorUserId: null,
        action: 'LOGIN_FAILED',
        entityType: 'USER',
        entityId: null,
        afterData: { username, reason: 'USER_NOT_FOUND' },
        requestId: command.requestId ?? null,
      });
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'اسم المستخدم أو كلمة المرور غير صحيحة',
        401,
      );
    }

    if (!user.isActive) {
      await this.audit.write({
        actorUserId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'USER',
        entityId: user.id,
        afterData: { username, reason: 'USER_DISABLED' },
        requestId: command.requestId ?? null,
      });
      throw new DomainError(
        ErrorCode.PERMISSION_DENIED,
        'هذا الحساب معطّل ولا يمكن تسجيل الدخول إليه',
        403,
      );
    }

    const valid = await this.passwordHasher.verify(
      user.passwordHash,
      command.password,
    );
    if (!valid) {
      await this.audit.write({
        actorUserId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'USER',
        entityId: user.id,
        afterData: { username, reason: 'INVALID_PASSWORD' },
        requestId: command.requestId ?? null,
      });
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'اسم المستخدم أو كلمة المرور غير صحيحة',
        401,
      );
    }

    const tokenPair = await this.tokenService.issueTokenPair({
      sub: user.id,
      username: user.username,
      roles: user.roles.map((r) => r.code),
      permissions: user.permissions,
    });

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: tokenPair.refreshTokenHash,
      expiresAt: tokenPair.refreshExpiresAt,
    });

    await this.users.recordLastLogin(user.id, new Date());

    await this.audit.write({
      actorUserId: user.id,
      action: 'LOGIN_SUCCEEDED',
      entityType: 'USER',
      entityId: user.id,
      requestId: command.requestId ?? null,
    });

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: tokenPair.refreshToken,
      user: user.toPublicProfile(),
    };
  }
}
