import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import {
  RoleEntity,
  type PermissionRecord,
} from '../../domain/entities/role.entity.js';
import type {
  CreateRoleInput,
  RoleRepository,
  UpdateRoleInput,
} from '../../domain/repositories/role.repository.js';

const ROLE_INCLUDE = {
  rolePermissions: {
    include: { permission: true },
  },
} as const;

function mapRole(record: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
  rolePermissions: Array<{ permission: { code: string } }>;
}): RoleEntity {
  return new RoleEntity(
    record.id,
    record.code,
    record.name,
    record.description,
    record.isSystemRole,
    record.rolePermissions.map((rp) => rp.permission.code),
    record.createdAt,
    record.updatedAt,
  );
}

@Injectable()
export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<RoleEntity | null> {
    const record = await this.prisma.role.findUnique({
      where: { id },
      include: ROLE_INCLUDE,
    });
    return record ? mapRole(record) : null;
  }

  async findByCode(code: string): Promise<RoleEntity | null> {
    const record = await this.prisma.role.findUnique({
      where: { code },
      include: ROLE_INCLUDE,
    });
    return record ? mapRole(record) : null;
  }

  async findManyByIds(ids: string[]): Promise<RoleEntity[]> {
    const records = await this.prisma.role.findMany({
      where: { id: { in: ids } },
      include: ROLE_INCLUDE,
    });
    return records.map(mapRole);
  }

  async listAll(): Promise<RoleEntity[]> {
    const records = await this.prisma.role.findMany({
      include: ROLE_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return records.map(mapRole);
  }

  listPermissions(): Promise<PermissionRecord[]> {
    return this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });
  }

  async create(input: CreateRoleInput): Promise<RoleEntity> {
    const permissions = await this.prisma.permission.findMany({
      where: { code: { in: input.permissionCodes } },
    });

    const created = await this.prisma.role.create({
      data: {
        code: input.code,
        name: input.name,
        description: input.description,
        isSystemRole: false,
        rolePermissions: {
          create: permissions.map((p) => ({ permissionId: p.id })),
        },
      },
      include: ROLE_INCLUDE,
    });
    return mapRole(created);
  }

  async update(id: string, input: UpdateRoleInput): Promise<RoleEntity> {
    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.permissionCodes !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        const permissions = await tx.permission.findMany({
          where: { code: { in: input.permissionCodes } },
        });
        if (permissions.length > 0) {
          await tx.rolePermission.createMany({
            data: permissions.map((p) => ({
              roleId: id,
              permissionId: p.id,
            })),
          });
        }
      }

      return tx.role.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
        },
        include: ROLE_INCLUDE,
      });
    });

    return mapRole(updated);
  }
}
