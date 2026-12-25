import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { CashboxCommandsService } from '../../application/cashbox-commands.service.js';
import { CashboxQueryService } from '../../application/cashbox-query.service.js';
import {
  CashboxStatementQueryDto,
  ListCashboxTransactionsQueryDto,
  PostCashboxAdjustmentDto,
  PostCashboxOpeningBalanceDto,
} from '../dto/cashbox.dto.js';

@ApiTags('Cashboxes')
@ApiBearerAuth()
@Controller('cashboxes')
export class CashboxesController {
  constructor(
    private readonly cashboxQuery: CashboxQueryService,
    private readonly cashboxCommands: CashboxCommandsService,
  ) {}

  @Get()
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'List store cashboxes with current balance' })
  list() {
    return this.cashboxQuery.listCashboxes();
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'Get cashbox details by ID' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.cashboxQuery.getById(id);
  }

  @Get(':id/balance')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'Get cashbox balance summary' })
  getBalance(@Param('id', ParseUUIDPipe) id: string) {
    return this.cashboxQuery.getBalance(id);
  }

  @Get(':id/transactions')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'List cashbox transactions with filters' })
  listTransactions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListCashboxTransactionsQueryDto,
  ) {
    return this.cashboxQuery.listTransactions(id, query);
  }

  @Get(':id/statement')
  @RequirePermissions(PermissionCode.CASHBOX_STATEMENT)
  @ApiOperation({ summary: 'Get cashbox statement for a date range' })
  getStatement(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CashboxStatementQueryDto,
  ) {
    return this.cashboxQuery.getStatement(id, query);
  }

  @Post(':id/opening-balance')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.CASHBOX_ADJUST)
  @ApiOperation({ summary: 'Post one-time documented cashbox opening balance' })
  postOpeningBalance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostCashboxOpeningBalanceDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.cashboxCommands.postOpeningBalance(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post(':id/adjustments')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.CASHBOX_ADJUST)
  @ApiOperation({ summary: 'Post a documented cashbox adjustment (IN/OUT)' })
  postAdjustment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostCashboxAdjustmentDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.cashboxCommands.postAdjustment(
      id,
      dto,
      actor.sub,
      req.requestId ?? null,
    );
  }
}
