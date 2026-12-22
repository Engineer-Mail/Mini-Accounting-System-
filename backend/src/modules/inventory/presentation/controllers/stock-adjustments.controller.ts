import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { normalizePagination } from '../../../../shared/application/dto/pagination.dto.js';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { StockAdjustmentsUseCases } from '../../application/use-cases/stock-adjustments.use-cases.js';
import {
  CancelStockAdjustmentDto,
  CreateStockAdjustmentDto,
  ListStockAdjustmentsQueryDto,
  UpdateStockAdjustmentDto,
} from '../dto/inventory.dto.js';

@ApiTags('Stock Adjustments')
@ApiBearerAuth()
@Controller('stock-adjustments')
export class StockAdjustmentsController {
  constructor(private readonly adjustments: StockAdjustmentsUseCases) {}

  @Get()
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'List stock adjustments with filters and pagination' })
  async list(@Query() query: ListStockAdjustmentsQueryDto) {
    const pag = normalizePagination(query);
    const result = await this.adjustments.list({
      page: pag.page,
      limit: pag.limit,
      status: query.status,
      search: pag.search,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.INVENTORY_VIEW)
  @ApiOperation({ summary: 'Get stock adjustment details with before/after quantities' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adjustments.getById(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.INVENTORY_ADJUST)
  @ApiOperation({ summary: 'Create a draft stock adjustment (no stock effect)' })
  create(
    @Body() dto: CreateStockAdjustmentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.adjustments.createDraft(
      {
        adjustmentDate: new Date(dto.adjustmentDate),
        reason: dto.reason,
        items: dto.items,
      },
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.INVENTORY_ADJUST)
  @ApiOperation({ summary: 'Update a draft stock adjustment' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStockAdjustmentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.adjustments.updateDraft(
      id,
      {
        adjustmentDate: new Date(dto.adjustmentDate),
        reason: dto.reason,
        items: dto.items,
      },
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post(':id/post')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.INVENTORY_ADJUST)
  @ApiOperation({ summary: 'Atomically post a draft stock adjustment' })
  post(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.adjustments.post(
      id,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.INVENTORY_ADJUST)
  @ApiOperation({ summary: 'Cancel/reverse a posted stock adjustment with reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelStockAdjustmentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.adjustments.cancel(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
