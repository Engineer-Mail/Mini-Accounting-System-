import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { CancelPaymentDto } from '../../../sales/presentation/dto/sales.dto.js';
import { PurchasesService } from '../../application/purchases.service.js';
import { CreateSupplierPaymentDto } from '../dto/purchases.dto.js';

@ApiTags('Supplier Payments')
@ApiBearerAuth()
@Controller('supplier-payments')
export class SupplierPaymentsController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Post()
  @RequirePermissions(PermissionCode.CASHBOX_PAYMENT)
  @ApiOperation({ summary: 'Pay cash against a posted purchase invoice' })
  create(
    @Body() dto: CreateSupplierPaymentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.purchasesService.createSupplierPayment(
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.CASHBOX_REVERSE)
  @ApiOperation({ summary: 'Reverse a supplier payment with mandatory reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPaymentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.purchasesService.cancelSupplierPayment(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
