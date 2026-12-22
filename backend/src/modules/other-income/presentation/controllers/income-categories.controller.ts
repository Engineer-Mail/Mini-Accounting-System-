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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { OtherIncomeService } from '../../application/other-income.service.js';
import {
  CreateIncomeCategoryDto,
  UpdateIncomeCategoryDto,
  UpdateIncomeCategoryStatusDto,
} from '../dto/other-income.dto.js';

@ApiTags('Income Categories')
@ApiBearerAuth()
@Controller('income-categories')
export class IncomeCategoriesController {
  constructor(private readonly otherIncomeService: OtherIncomeService) {}

  @Get()
  @RequirePermissions(PermissionCode.OTHER_INCOME_VIEW)
  @ApiOperation({ summary: 'List other income categories' })
  list(@Query('activeOnly') activeOnly?: string) {
    return this.otherIncomeService.listCategories(activeOnly !== 'true');
  }

  @Post()
  @RequirePermissions(PermissionCode.OTHER_INCOME_CREATE)
  @ApiOperation({ summary: 'Create an income category' })
  create(
    @Body() dto: CreateIncomeCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.otherIncomeService.createCategory(dto, actor.sub);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.OTHER_INCOME_CREATE)
  @ApiOperation({ summary: 'Update an income category' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncomeCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.otherIncomeService.updateCategory(id, dto, actor.sub);
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.OTHER_INCOME_CREATE)
  @ApiOperation({ summary: 'Activate or deactivate an income category' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncomeCategoryStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.otherIncomeService.setCategoryStatus(
      id,
      dto.isActive,
      actor.sub,
    );
  }
}
