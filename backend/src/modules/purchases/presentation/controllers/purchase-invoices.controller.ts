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
import { PurchasesService } from '../../application/purchases.service.js';
import {
  CancelPurchaseInvoiceDto,
  CreatePurchaseInvoiceDto,
  ListPurchaseInvoicesQueryDto,
  PostPurchaseInvoiceDto,
  UpdatePurchaseInvoiceDto,
} from '../dto/purchases.dto.js';

@ApiTags('Purchases')
@ApiBearerAuth()
@Controller('purchase-invoices')
export class PurchaseInvoicesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get()
  @RequirePermissions(PermissionCode.PURCHASES_VIEW)
  @ApiOperation({ summary: 'List purchase invoices with filters and pagination' })
  async list(@Query() query: ListPurchaseInvoicesQueryDto) {
    const result = await this.purchasesService.list(query);
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.PURCHASES_VIEW)
  @ApiOperation({ summary: 'Get purchase invoice details with payment history' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchasesService.getById(id);
  }

  @Post()
  @RequirePermissions(PermissionCode.PURCHASES_CREATE)
  @ApiOperation({ summary: 'Create a draft purchase invoice' })
  create(
    @Body() dto: CreatePurchaseInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.purchasesService.createDraft(
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Put(':id')
  @RequirePermissions(PermissionCode.PURCHASES_EDIT_DRAFT)
  @ApiOperation({ summary: 'Update a draft purchase invoice' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePurchaseInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.purchasesService.updateDraft(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post(':id/post')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.PURCHASES_POST)
  @ApiOperation({ summary: 'Atomically post a draft purchase invoice' })
  post(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostPurchaseInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.purchasesService.postInvoice(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.PURCHASES_CANCEL)
  @ApiOperation({ summary: 'Cancel/reverse a purchase invoice with mandatory reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPurchaseInvoiceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.purchasesService.cancelInvoice(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Get(':id/print')
  @RequirePermissions(PermissionCode.PURCHASES_PRINT)
  @ApiOperation({ summary: 'Get purchase invoice print snapshot with store details' })
  print(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchasesService.getPrintData(id);
  }
}
