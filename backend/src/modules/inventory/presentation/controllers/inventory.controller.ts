import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { normalizePagination } from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { InventoryQueriesUseCases } from '../../application/use-cases/inventory-queries.use-cases.js';
import {
  ListInventoryMovementsQueryDto,
  ListInventoryQueryDto,
  ListLowStockQueryDto,
} from '../dto/inventory.dto.js';

function parseDateBoundary(
  value: string | undefined,
  endOfDay: boolean,
): Date | undefined {
  if (!value) return undefined;
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = isDateOnly
    ? new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new DomainError(
      ErrorCode.VALIDATION_ERROR,
      'تنسيق التاريخ غير صالح',
      400,
    );
  }
  return date;
}

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly queries: InventoryQueriesUseCases) {}

  @Get()
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'List current product stock balances and valuation' })
  async listBalances(@Query() query: ListInventoryQueryDto) {
    const pag = normalizePagination(query);
    const result = await this.queries.listBalances({
      page: pag.page,
      limit: pag.limit,
      search: pag.search,
      categoryId: query.categoryId,
      isActive: query.isActive,
      lowStockOnly: query.lowStockOnly,
    });
    return { data: result.items, meta: result.meta };
  }

  @Get('low-stock')
  @RequirePermissions(PermissionCode.INVENTORY_LOW_STOCK)
  @ApiOperation({ summary: 'List products at or below reorder level' })
  async listLowStock(@Query() query: ListLowStockQueryDto) {
    const pag = normalizePagination(query);
    const result = await this.queries.listLowStock({
      page: pag.page,
      limit: pag.limit,
      categoryId: query.categoryId,
      search: pag.search,
    });
    return { data: result.items, meta: result.meta };
  }

  @Get('movements')
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'List all posted inventory movements' })
  async listMovements(@Query() query: ListInventoryMovementsQueryDto) {
    const pag = normalizePagination(query);
    const from = parseDateBoundary(query.from, false);
    const to = parseDateBoundary(query.to, true);
    if (from && to && from > to) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية',
        400,
      );
    }
    const result = await this.queries.listMovements({
      page: pag.page,
      limit: pag.limit,
      productId: query.productId,
      movementType: query.movementType,
      sourceType: query.sourceType,
      from,
      to,
    });
    return { data: result.items, meta: result.meta };
  }

  @Get('reconciliation')
  @RequirePermissions(PermissionCode.INVENTORY_RECONCILE)
  @ApiOperation({
    summary: 'Reconcile recorded inventory balances against movement ledger',
  })
  reconcile() {
    return this.queries.reconcileAll();
  }

  @Get('products/:productId')
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'Get stock details for a specific product' })
  getProductStock(@Param('productId', ParseUUIDPipe) productId: string) {
    return this.queries.getProductStock(productId);
  }

  @Get('products/:productId/movements')
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'List movement history for a specific product' })
  async listProductMovements(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query() query: ListInventoryMovementsQueryDto,
  ) {
    const pag = normalizePagination(query);
    const from = parseDateBoundary(query.from, false);
    const to = parseDateBoundary(query.to, true);
    if (from && to && from > to) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية',
        400,
      );
    }
    const result = await this.queries.listProductMovements(productId, {
      page: pag.page,
      limit: pag.limit,
      movementType: query.movementType,
      sourceType: query.sourceType,
      from,
      to,
    });
    return { data: result.items, meta: result.meta };
  }
}
