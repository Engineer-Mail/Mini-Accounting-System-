export interface UserRoleSummary {
  id: string;
  code: string;
  name: string;
}

export class UserEntity {
  constructor(
    public readonly id: string,
    public readonly username: string,
    public readonly passwordHash: string,
    public readonly displayName: string,
    public readonly isActive: boolean,
    public readonly lastLoginAt: Date | null,
    public readonly roles: UserRoleSummary[],
    public readonly permissions: string[],
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  hasPermission(permission: string): boolean {
    return this.permissions.includes(permission);
  }

  /** Safe public projection that never exposes passwordHash. */
  toPublicProfile() {
    return {
      id: this.id,
      username: this.username,
      displayName: this.displayName,
      isActive: this.isActive,
      lastLoginAt: this.lastLoginAt?.toISOString() ?? null,
      roles: this.roles,
      permissions: this.permissions,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }
}
