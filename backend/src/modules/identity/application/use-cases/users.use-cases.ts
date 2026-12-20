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
  ROLE_REPOSITORY,
  type RoleRepository,
} from '../../domain/repositories/role.repository.js';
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

@Injectable()
export class ListUsersUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(query: {
    page: number;
    limit: number;
    q?: string;
    isActive?: boolean;
  }) {
    const { items, total } = await this.users.list(query);
    return {
      data: items.map((u) => u.toPublicProfile()),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 0,
      },
    };
  }
}

@Injectable()
export class GetUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المستخدم غير موجود',
        404,
      );
    }
    return user.toPublicProfile();
  }
}

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    username: string;
    password: string;
    displayName: string;
    roleIds?: string[];
    actorUserId: string;
    requestId?: string | null;
  }) {
    const username = input.username.trim();
    const existing = await this.users.findByUsername(username);
    if (existing) {
      throw new DomainError(
        ErrorCode.DUPLICATE_USERNAME,
        'اسم المستخدم مستخدم مسبقاً',
        409,
      );
    }

    const roleIds = [...new Set(input.roleIds ?? [])];
    if (roleIds.length > 0) {
      const foundRoles = await this.roles.findManyByIds(roleIds);
      if (foundRoles.length !== roleIds.length) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'أحد الأدوار المحددة غير موجود',
          404,
        );
      }
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const created = await this.users.create({
      username,
      passwordHash,
      displayName: input.displayName.trim(),
      roleIds,
      createdBy: input.actorUserId,
    });

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: created.id,
      afterData: {
        username: created.username,
        displayName: created.displayName,
        roles: created.roles.map((r) => r.code),
      },
      requestId: input.requestId ?? null,
    });

    return created.toPublicProfile();
  }
}

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    id: string;
    displayName?: string;
    password?: string;
    actorUserId: string;
    requestId?: string | null;
  }) {
    const existing = await this.users.findById(input.id);
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المستخدم غير موجود',
        404,
      );
    }

    const passwordHash = input.password
      ? await this.passwordHasher.hash(input.password)
      : undefined;

    const updated = await this.users.update(input.id, {
      displayName: input.displayName?.trim(),
      passwordHash,
      updatedBy: input.actorUserId,
    });

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: updated.id,
      beforeData: { displayName: existing.displayName },
      afterData: {
        displayName: updated.displayName,
        passwordChanged: Boolean(input.password),
      },
      requestId: input.requestId ?? null,
    });

    return updated.toPublicProfile();
  }
}

@Injectable()
export class SetUserActiveUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: RefreshTokenRepository,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    id: string;
    isActive: boolean;
    actorUserId: string;
    requestId?: string | null;
  }) {
    const existing = await this.users.findById(input.id);
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المستخدم غير موجود',
        404,
      );
    }

    const updated = await this.users.setActive(
      input.id,
      input.isActive,
      input.actorUserId,
    );

    if (!input.isActive) {
      await this.refreshTokens.revokeAllForUser(input.id);
    }

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'USER_ACTIVATION_CHANGED',
      entityType: 'USER',
      entityId: updated.id,
      beforeData: { isActive: existing.isActive },
      afterData: { isActive: updated.isActive },
      requestId: input.requestId ?? null,
    });

    return updated.toPublicProfile();
  }
}

@Injectable()
export class AssignUserRolesUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepository,
    @Inject(AUDIT_WRITER) private readonly audit: AuditWriter,
  ) {}

  async execute(input: {
    id: string;
    roleIds: string[];
    actorUserId: string;
    requestId?: string | null;
  }) {
    const existing = await this.users.findById(input.id);
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المستخدم غير موجود',
        404,
      );
    }

    const roleIds = [...new Set(input.roleIds)];
    const foundRoles = await this.roles.findManyByIds(roleIds);
    if (foundRoles.length !== roleIds.length) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'أحد الأدوار المحددة غير موجود',
        404,
      );
    }

    const updated = await this.users.assignRoles(
      input.id,
      roleIds,
      input.actorUserId,
    );

    await this.audit.write({
      actorUserId: input.actorUserId,
      action: 'USER_ROLES_ASSIGNED',
      entityType: 'USER',
      entityId: updated.id,
      beforeData: { roles: existing.roles.map((r) => r.code) },
      afterData: { roles: updated.roles.map((r) => r.code) },
      requestId: input.requestId ?? null,
    });

    return updated.toPublicProfile();
  }
}
