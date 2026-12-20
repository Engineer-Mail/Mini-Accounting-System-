import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import type { AccessTokenPayload } from '../../application/ports/token-service.port.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AccessTokenPayload }>();
    const userPermissions = request.user?.permissions ?? [];

    const hasAll = required.every((code) => userPermissions.includes(code));
    if (!hasAll) {
      throw new DomainError(
        ErrorCode.PERMISSION_DENIED,
        'ليست لديك الصلاحية الكافية لتنفيذ هذه العملية',
        403,
        { required },
      );
    }

    return true;
  }
}
