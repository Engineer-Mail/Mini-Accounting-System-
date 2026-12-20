import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  TOKEN_SERVICE,
  type AccessTokenPayload,
  type TokenService,
} from '../../application/ports/token-service.port.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AccessTokenPayload }>();

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'يجب تسجيل الدخول للوصول إلى هذا المورد',
        401,
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'رمز المصادقة غير موجود',
        401,
      );
    }

    try {
      request.user = await this.tokenService.verifyAccessToken(token);
      return true;
    } catch {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'رمز المصادقة غير صالح أو منتهي الصلاحية',
        401,
      );
    }
  }
}
