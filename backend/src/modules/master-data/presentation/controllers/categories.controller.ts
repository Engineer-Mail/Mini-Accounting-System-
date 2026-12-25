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
  CreateCategoryDto,
  SetActiveStatusDto,
  UpdateCategoryDto,
} from '../dto/master-data.dto.js';

@ApiTags('Categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: MasterDataService) {}

  @Get()
  @RequirePermissions(PermissionCode.CATEGORIES_VIEW)
  @ApiOperation({ summary: 'List product categories' })
  list(@Query('isActive') isActive?: string) {
    return this.service.listCategories(isActive !== 'true');
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.CATEGORIES_VIEW)
  @ApiOperation({ summary: 'Get category details' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getCategory(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Create a product category' })
  create(
    @Body() dto: CreateCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.createCategory(dto, actor.sub, req.requestId ?? null);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Update a product category' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.updateCategory(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.CATEGORIES_MANAGE)
  @ApiOperation({ summary: 'Activate or deactivate a category' })
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.service.setCategoryStatus(
      id,
      dto.isActive,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
