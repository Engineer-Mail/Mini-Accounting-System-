import { SetMetadata } from '@nestjs/common';
import type { PermissionCodeType } from '../../domain/enums/permission.enum.js';

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';
export const RequirePermissions = (...permissions: PermissionCodeType[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
