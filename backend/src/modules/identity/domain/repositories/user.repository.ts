import type { UserEntity } from '../entities/user.entity.js';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface CreateUserInput {
  username: string;
  passwordHash: string;
  displayName: string;
  roleIds: string[];
  createdBy: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  passwordHash?: string;
  updatedBy: string | null;
}

export interface ListUsersQuery {
  page: number;
  limit: number;
  q?: string;
  isActive?: boolean;
}

export interface PaginatedUsers {
  items: UserEntity[];
  total: number;
}

export interface UserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByUsername(username: string): Promise<UserEntity | null>;
  list(query: ListUsersQuery): Promise<PaginatedUsers>;
  create(input: CreateUserInput): Promise<UserEntity>;
  update(id: string, input: UpdateUserInput): Promise<UserEntity>;
  setActive(
    id: string,
    isActive: boolean,
    updatedBy: string | null,
  ): Promise<UserEntity>;
  assignRoles(
    id: string,
    roleIds: string[],
    updatedBy: string | null,
  ): Promise<UserEntity>;
  recordLastLogin(id: string, at: Date): Promise<void>;
}
