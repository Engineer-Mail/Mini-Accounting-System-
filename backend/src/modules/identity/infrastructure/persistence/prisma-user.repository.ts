import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { UserEntity } from '../../domain/entities/user.entity.js';
import type {
  CreateUserInput,
  ListUsersQuery,
  PaginatedUsers,
  UpdateUserInput,
  UserRepository,
} from '../../domain/repositories/user.repository.js';

const USER_INCLUDE = {
  userRoles: {
    include: {
      role: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
  },
} as const;

type PrismaUserWithRelations = NonNullable<
  Awaited<
    ReturnType<
      PrismaService['user']['findUnique'] & {
        (...args: never[]): Promise<never>;
      }
    >
  >
>;

function mapUser(record: {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  userRoles: Array<{
    role: {
      id: string;
      code: string;
      name: string;
      rolePermissions: Array<{ permission: { code: string } }>;
    };
  }>;
}): UserEntity {
  const roles = record.userRoles.map((ur) => ({
    id: ur.role.id,
    code: ur.role.code,
    name: ur.role.name,
  }));

  const permissionSet = new Set<string>();
  for (const ur of record.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permissionSet.add(rp.permission.code);
    }
  }

  return new UserEntity(
    record.id,
    record.username,
    record.passwordHash,
    record.displayName,
    record.isActive,
    record.lastLoginAt,
    roles,
    [...permissionSet],
    record.createdAt,
    record.updatedAt,
  );
}

void (undefined as unknown as PrismaUserWithRelations);

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<UserEntity | null> {
    const record = await this.prisma.user.findUnique({
      where: { id },
      include: USER_INCLUDE,
    });
    return record ? mapUser(record) : null;
  }

  async findByUsername(username: string): Promise<UserEntity | null> {
    const record = await this.prisma.user.findUnique({
      where: { username },
      include: USER_INCLUDE,
    });
    return record ? mapUser(record) : null;
  }

  async list(query: ListUsersQuery): Promise<PaginatedUsers> {
    const where = {
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.q
        ? {
            OR: [
              { username: { contains: query.q, mode: 'insensitive' as const } },
              {
                displayName: {
                  contains: query.q,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map(mapUser),
      total,
    };
  }

  async create(input: CreateUserInput): Promise<UserEntity> {
    const created = await this.prisma.user.create({
      data: {
        username: input.username,
        passwordHash: input.passwordHash,
        displayName: input.displayName,
        createdBy: input.createdBy,
        updatedBy: input.createdBy,
        userRoles: {
          create: input.roleIds.map((roleId) => ({ roleId })),
        },
      },
      include: USER_INCLUDE,
    });
    return mapUser(created);
  }

  async update(id: string, input: UpdateUserInput): Promise<UserEntity> {
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(input.displayName !== undefined
          ? { displayName: input.displayName }
          : {}),
        ...(input.passwordHash !== undefined
          ? { passwordHash: input.passwordHash }
          : {}),
        updatedBy: input.updatedBy,
      },
      include: USER_INCLUDE,
    });
    return mapUser(updated);
  }

  async setActive(
    id: string,
    isActive: boolean,
    updatedBy: string | null,
  ): Promise<UserEntity> {
    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive, updatedBy },
      include: USER_INCLUDE,
    });
    return mapUser(updated);
  }

  async assignRoles(
    id: string,
    roleIds: string[],
    updatedBy: string | null,
  ): Promise<UserEntity> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } });
      if (roleIds.length > 0) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId: id, roleId })),
        });
      }
      return tx.user.update({
        where: { id },
        data: { updatedBy },
        include: USER_INCLUDE,
      });
    });
    return mapUser(updated);
  }

  async recordLastLogin(id: string, at: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastLoginAt: at },
    });
  }
}
