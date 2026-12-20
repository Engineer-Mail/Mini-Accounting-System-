import type { PermissionRecord, RoleEntity } from '../entities/role.entity.js';

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');

export interface CreateRoleInput {
  code: string;
  name: string;
  description: string | null;
  permissionCodes: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string | null;
  permissionCodes?: string[];
}

export interface RoleRepository {
  findById(id: string): Promise<RoleEntity | null>;
  findByCode(code: string): Promise<RoleEntity | null>;
  findManyByIds(ids: string[]): Promise<RoleEntity[]>;
  listAll(): Promise<RoleEntity[]>;
  listPermissions(): Promise<PermissionRecord[]>;
  create(input: CreateRoleInput): Promise<RoleEntity>;
  update(id: string, input: UpdateRoleInput): Promise<RoleEntity>;
}
