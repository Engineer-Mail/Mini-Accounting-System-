import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../application/ports/token-service.port.js';
import {
  AssignUserRolesUseCase,
  CreateUserUseCase,
  GetUserUseCase,
  ListUsersUseCase,
  SetUserActiveUseCase,
  UpdateUserUseCase,
} from '../../application/use-cases/users.use-cases.js';
import { PermissionCode } from '../../domain/enums/permission.enum.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { RequirePermissions } from '../decorators/require-permissions.decorator.js';
import {
  AssignUserRolesDto,
  CreateUserDto,
  ListUsersQueryDto,
  SetUserActiveDto,
  UpdateUserDto,
} from '../dto/user.dto.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly getUser: GetUserUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly setUserActive: SetUserActiveUseCase,
    private readonly assignRoles: AssignUserRolesUseCase,
  ) {}

  @Get()
  @RequirePermissions(PermissionCode.USERS_VIEW)
  @ApiOperation({ summary: 'List users with pagination and search' })
  list(@Query() query: ListUsersQueryDto) {
    return this.listUsers.execute(query);
  }

  @Post()
  @RequirePermissions(PermissionCode.USERS_CREATE)
  @ApiOperation({ summary: 'Create a new user account' })
  create(
    @Body() dto: CreateUserDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.createUser.execute({
      username: dto.username,
      password: dto.password,
      displayName: dto.displayName,
      roleIds: dto.roleIds,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.USERS_VIEW)
  @ApiOperation({ summary: 'Get user details' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.getUser.execute(id);
  }

  @Patch(':id')
  @RequirePermissions(PermissionCode.USERS_UPDATE)
  @ApiOperation({ summary: 'Update user display name or reset password' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.updateUser.execute({
      id,
      displayName: dto.displayName,
      password: dto.password,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }

  @Patch(':id/activation')
  @RequirePermissions(PermissionCode.USERS_ACTIVATE)
  @ApiOperation({ summary: 'Activate or deactivate a user account' })
  setActivation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserActiveDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.setUserActive.execute({
      id,
      isActive: dto.isActive,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }

  @Put(':id/roles')
  @RequirePermissions(PermissionCode.USERS_ASSIGN_ROLES)
  @ApiOperation({ summary: 'Replace roles assigned to a user' })
  replaceRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignUserRolesDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.assignRoles.execute({
      id,
      roleIds: dto.roleIds,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }
}
