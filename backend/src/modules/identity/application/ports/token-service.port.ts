export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface AccessTokenPayload {
  sub: string;
  username: string;
  roles: string[];
  permissions: string[];
}

export interface GeneratedTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenHash: string;
  refreshExpiresAt: Date;
}

export interface TokenService {
  issueTokenPair(payload: AccessTokenPayload): Promise<GeneratedTokenPair>;
  verifyAccessToken(token: string): Promise<AccessTokenPayload>;
  verifyRefreshToken(token: string): Promise<{ sub: string }>;
  hashToken(rawToken: string): string;
}
