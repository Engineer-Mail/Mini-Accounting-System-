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
import { SalesService } from '../../application/sales.service.js';
import {
  CancelPaymentDto,
  CreateCustomerReceiptDto,
} from '../dto/sales.dto.js';

@ApiTags('Customer Receipts')
@ApiBearerAuth()
@Controller('customer-receipts')
export class CustomerReceiptsController {
  constructor(private readonly salesService: SalesService) {}

  @Post()
  @RequirePermissions(PermissionCode.CASHBOX_RECEIPT)
  @ApiOperation({ summary: 'Collect cash against a posted sales invoice' })
  create(
    @Body() dto: CreateCustomerReceiptDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.salesService.createCustomerReceipt(
      dto,
      actor.sub,
      req.requestId ?? null,
      idempotencyKey,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.CASHBOX_REVERSE)
  @ApiOperation({ summary: 'Reverse a customer receipt with mandatory reason' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPaymentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.salesService.cancelCustomerReceipt(
      id,
      dto.reason,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
