export class RoleEntity {
  constructor(
    public readonly id: string,
    public readonly code: string,
    public readonly name: string,
    public readonly description: string | null,
    public readonly isSystemRole: boolean,
    public readonly permissions: string[],
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  toPublicView() {
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      description: this.description,
      isSystemRole: this.isSystemRole,
      permissions: this.permissions,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}

export interface PermissionRecord {
  id: string;
  code: string;
  name: string;
  module: string;
}
