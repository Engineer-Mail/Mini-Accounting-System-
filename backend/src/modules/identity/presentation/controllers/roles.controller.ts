import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../application/ports/token-service.port.js';
import {
  CreateRoleUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  UpdateRoleUseCase,
} from '../../application/use-cases/roles.use-cases.js';
import { PermissionCode } from '../../domain/enums/permission.enum.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { RequirePermissions } from '../decorators/require-permissions.decorator.js';
import { CreateRoleDto, UpdateRoleDto } from '../dto/role.dto.js';

@ApiTags('Roles & Permissions')
@ApiBearerAuth()
@Controller()
export class RolesController {
  constructor(
    private readonly listRoles: ListRolesUseCase,
    private readonly listPermissions: ListPermissionsUseCase,
    private readonly createRole: CreateRoleUseCase,
    private readonly updateRole: UpdateRoleUseCase,
  ) {}

  @Get('roles')
  @RequirePermissions(PermissionCode.ROLES_VIEW)
  @ApiOperation({ summary: 'List all roles with assigned permission codes' })
  roles() {
    return this.listRoles.execute();
  }

  @Post('roles')
  @RequirePermissions(PermissionCode.ROLES_CREATE)
  @ApiOperation({ summary: 'Create a custom role' })
  create(
    @Body() dto: CreateRoleDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.createRole.execute({
      code: dto.code,
      name: dto.name,
      description: dto.description,
      permissionCodes: dto.permissionCodes,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }

  @Patch('roles/:id')
  @RequirePermissions(PermissionCode.ROLES_UPDATE)
  @ApiOperation({ summary: 'Update role metadata and permissions' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.updateRole.execute({
      id,
      name: dto.name,
      description: dto.description,
      permissionCodes: dto.permissionCodes,
      actorUserId: actor.sub,
      requestId: req.requestId ?? null,
    });
  }

  @Get('permissions')
  @RequirePermissions(PermissionCode.PERMISSIONS_VIEW)
  @ApiOperation({ summary: 'List the full permission catalog' })
  permissions() {
    return this.listPermissions.execute();
  }
}
