import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { CashboxQueryService } from '../../application/cashbox-query.service.js';
import {
  CashboxStatementQueryDto,
  ListCashboxTransactionsQueryDto,
} from '../dto/cashbox.dto.js';

@ApiTags('Cashboxes')
@ApiBearerAuth()
@Controller('cashboxes')
export class CashboxesController {
  constructor(private readonly cashboxQuery: CashboxQueryService) {}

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
}
