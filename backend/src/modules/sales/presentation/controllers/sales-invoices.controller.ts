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
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { SalesService } from '../../application/sales.service.js';
import {
  CancelSalesInvoiceDto,
  CreateSalesInvoiceDto,
  ListSalesInvoicesQueryDto,
  PostSalesInvoiceDto,
  UpdateSalesInvoiceDto,
} from '../dto/sales.dto.js';

@ApiTags('Sales')
@ApiBearerAuth()
@Controller('sales-invoices')
export class SalesInvoicesController {
  constructor(private readonly salesService: SalesService) {}

  @Get()
  @RequirePermissions(PermissionCode.SALES_VIEW)
  @ApiOperation({ summary: 'List sales invoices with filters and pagination' })
  async list(@Query() query: ListSalesInvoicesQueryDto) {
    const result = await this.salesService.list(query);
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.SALES_VIEW)
  @ApiOperation({ summary: 'Get sales invoice details with payment history' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.salesService.getById(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.SALES_CREATE)
  @ApiOperation({ summary: 'Create a draft sales invoice' })
  create(
    @Body() dto: CreateSalesInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.salesService.createDraft(dto, actor.sub, req.requestId ?? null);
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.SALES_EDIT_DRAFT)
  @ApiOperation({ summary: 'Update a draft sales invoice' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSalesInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.salesService.updateDraft(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post(':id/post')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.SALES_POST)
  @ApiOperation({ summary: 'Atomically post a draft sales invoice' })
  post(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostSalesInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.salesService.postInvoice(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.SALES_CANCEL)
  @ApiOperation({ summary: 'Cancel/reverse a sales invoice with mandatory reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSalesInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.salesService.cancelInvoice(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Get(':id/print')
  @RequirePermissions(PermissionCode.SALES_PRINT)
  @ApiOperation({ summary: 'Get sales invoice print snapshot with store details' })
  print(@Param('id', ParseUUIDPipe) id: string) {
    return this.salesService.getPrintData(id);
  }
}
