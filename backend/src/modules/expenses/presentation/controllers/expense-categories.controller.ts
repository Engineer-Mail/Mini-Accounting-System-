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
import { ExpensesService } from '../../application/expenses.service.js';
import {
  CreateExpenseCategoryDto,
  UpdateCategoryStatusDto,
  UpdateExpenseCategoryDto,
} from '../dto/expenses.dto.js';

@ApiTags('Expense Categories')
@ApiBearerAuth()
@Controller('expense-categories')
export class ExpenseCategoriesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @RequirePermissions(PermissionCode.EXPENSES_VIEW)
  @ApiOperation({ summary: 'List expense categories' })
  list(@Query('activeOnly') activeOnly?: string) {
    return this.expensesService.listCategories(activeOnly !== 'true');
  }

  @Post()
  @RequirePermissions(PermissionCode.EXPENSES_CREATE)
  @ApiOperation({ summary: 'Create an expense category' })
  create(
    @Body() dto: CreateExpenseCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.expensesService.createCategory(dto, actor.sub);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.EXPENSES_CREATE)
  @ApiOperation({ summary: 'Update an expense category' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseCategoryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.expensesService.updateCategory(id, dto, actor.sub);
  }

  @Patch(':id/status')
  @RequirePermissions(PermissionCode.EXPENSES_CREATE)
  @ApiOperation({ summary: 'Activate or deactivate an expense category' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryStatusDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.expensesService.setCategoryStatus(id, dto.isActive, actor.sub);
  }
}
