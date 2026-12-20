import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AUDIT_WRITER } from './application/ports/audit-writer.port.js';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port.js';
import { TOKEN_SERVICE } from './application/ports/token-service.port.js';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case.js';
import { LoginUseCase } from './application/use-cases/login.use-case.js';
import { LogoutUseCase } from './application/use-cases/logout.use-case.js';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token.use-case.js';
import {
  CreateRoleUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  UpdateRoleUseCase,
} from './application/use-cases/roles.use-cases.js';
import {
  AssignUserRolesUseCase,
  CreateUserUseCase,
  GetUserUseCase,
  ListUsersUseCase,
  SetUserActiveUseCase,
  UpdateUserUseCase,
} from './application/use-cases/users.use-cases.js';
import { REFRESH_TOKEN_REPOSITORY } from './domain/repositories/refresh-token.repository.js';
import { ROLE_REPOSITORY } from './domain/repositories/role.repository.js';
import { USER_REPOSITORY } from './domain/repositories/user.repository.js';
import { PrismaAuditWriter } from './infrastructure/persistence/prisma-audit.writer.js';
import { PrismaRefreshTokenRepository } from './infrastructure/persistence/prisma-refresh-token.repository.js';
import { PrismaRoleRepository } from './infrastructure/persistence/prisma-role.repository.js';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository.js';
import { Argon2PasswordHasher } from './infrastructure/security/argon2-password-hasher.js';
import { JwtTokenService } from './infrastructure/security/jwt-token.service.js';
import { AuthController } from './presentation/controllers/auth.controller.js';
import { RolesController } from './presentation/controllers/roles.controller.js';
import { UsersController } from './presentation/controllers/users.controller.js';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard.js';
import { PermissionsGuard } from './presentation/guards/permissions.guard.js';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController, UsersController, RolesController],
  providers: [
    // Infrastructure bindings for ports
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: ROLE_REPOSITORY, useClass: PrismaRoleRepository },
    {
      provide: REFRESH_TOKEN_REPOSITORY,
      useClass: PrismaRefreshTokenRepository,
    },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: AUDIT_WRITER, useClass: PrismaAuditWriter },

    // Use Cases
    LoginUseCase,
    RefreshTokenUseCase,
    LogoutUseCase,
    GetCurrentUserUseCase,
    ListUsersUseCase,
    GetUserUseCase,
    CreateUserUseCase,
    UpdateUserUseCase,
    SetUserActiveUseCase,
    AssignUserRolesUseCase,
    ListRolesUseCase,
    ListPermissionsUseCase,
    CreateRoleUseCase,
    UpdateRoleUseCase,

    // Guards
    JwtAuthGuard,
    PermissionsGuard,
  ],
  exports: [
    TOKEN_SERVICE,
    AUDIT_WRITER,
    JwtAuthGuard,
    PermissionsGuard,
    USER_REPOSITORY,
  ],
})
export class IdentityModule {}
