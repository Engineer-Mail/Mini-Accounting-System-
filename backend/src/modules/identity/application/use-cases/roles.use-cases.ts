import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import {
  ROLE_REPOSITORY,
  type RoleRepository,
} from '../../domain/repositories/role.repository.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../ports/audit-writer.port.js';

@Injectable()
export class ListRolesUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
  ) {}

  async execute() {
    const items = await this.roles.listAll();
    return items.map((r) => r.toPublicView());
  }
}

@Injectable()
export class ListPermissionsUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
  ) {}

  async execute() {
    return this.roles.listPermissions();
  }
}

@Injectable()
export class CreateRoleUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    code: string;
    name: string;
    description?: string | null;
    permissionCodes: string[];
    actorUserId: string;
    requestId?: string | null;
  }) {
    const code = input.code.trim().toUpperCase();
    const existing = await this.roles.findByCode(code);
    if (existing) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'رمز الدور مستخدم مسبقاً',
        409,
      );
    }

    const created = await this.roles.create({
      code,
      name: input.name.trim(),
      description: input.description?.trim() ?? null,
      permissionCodes: [...new Set(input.permissionCodes)],
    });

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'ROLE_CREATED',
      entityType: 'ROLE',
      entityId: created.id,
      afterData: {
        code: created.code,
        name: created.name,
        permissions: created.permissions,
      },
      requestId: input.requestId ?? null,
    });

    return created.toPublicView();
  }
}

@Injectable()
export class UpdateRoleUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    id: string;
    name?: string;
    description?: string | null;
    permissionCodes?: string[];
    actorUserId: string;
    requestId?: string | null;
  }) {
    const existing = await this.roles.findById(input.id);
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'الدور غير موجود',
        404,
      );
    }

    const updated = await this.roles.update(input.id, {
      name: input.name?.trim(),
      description:
        input.description === undefined
          ? undefined
          : (input.description?.trim() ?? null),
      permissionCodes: input.permissionCodes
        ? [...new Set(input.permissionCodes)]
        : undefined,
    });

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'ROLE_UPDATED',
      entityType: 'ROLE',
      entityId: updated.id,
      beforeData: {
        name: existing.name,
        permissions: existing.permissions,
      },
      afterData: {
        name: updated.name,
        permissions: updated.permissions,
      },
      requestId: input.requestId ?? null,
    });

    return updated.toPublicView();
  }
}
