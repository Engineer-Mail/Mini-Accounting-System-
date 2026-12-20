export interface UserRoleSummary {
  id: string;
  code: string;
  name: string;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  roles: UserRoleSummary[];
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}
