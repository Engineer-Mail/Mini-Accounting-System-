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
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { MasterDataService } from '../../application/master-data.service.js';
import {
  CreateUnitDto,
  SetActiveStatusDto,
  UpdateUnitDto,
} from '../dto/master-data.dto.js';

@ApiTags('Units')
@ApiBearerAuth()
@Controller('units')
export class UnitsController {
  constructor(private readonly service: MasterDataService) {}

  @Get()
  @RequirePermissions(PermissionCode.PRODUCTS_VIEW)
  @ApiOperation({ summary: 'List measurement units' })
  list(@Query('isActive') isActive?: string) {
    return this.service.listUnits(isActive !== 'true');
  }

  @Post()
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Create a measurement unit' })
  create(
    @Body() dto: CreateUnitDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.createUnit(dto, actor.sub, req.requestId ?? null);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Update a measurement unit' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUnitDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.updateUnit(id, dto, actor.sub, req.requestId ?? null);
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Activate or deactivate a unit' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.setUnitStatus(
      id,
      dto.isActive,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
