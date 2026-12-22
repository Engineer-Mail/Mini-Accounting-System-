import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { DebtsQueryService } from '../../application/debts-query.service.js';
import {
  ListDebtsQueryDto,
  ListPaymentTransactionsQueryDto,
  PartyStatementQueryDto,
} from '../dto/debts.dto.js';

@ApiTags('Debts & Statements')
@ApiBearerAuth()
@Controller()
export class DebtsController {
  constructor(private readonly debtsQuery: DebtsQueryService) {}

  @Get('debts/summary')
  @RequirePermissions(PermissionCode.DEBTS_VIEW)
  @ApiOperation({ summary: 'Get total receivables and payables summary' })
  getSummary() {
    return this.debtsQuery.getSummary();
  }

  @Get('debts/customers')
  @RequirePermissions(PermissionCode.DEBTS_VIEW)
  @ApiOperation({ summary: 'List customer receivable balances' })
  listCustomerDebts(@Query() query: ListDebtsQueryDto) {
    return this.debtsQuery.listDebtsByKind('CUSTOMER', query);
  }

  @Get('debts/suppliers')
  @RequirePermissions(PermissionCode.DEBTS_VIEW)
  @ApiOperation({ summary: 'List supplier payable balances' })
  listSupplierDebts(@Query() query: ListDebtsQueryDto) {
    return this.debtsQuery.listDebtsByKind('SUPPLIER', query);
  }

  @Get('parties/:id/statement')
  @RequirePermissions(PermissionCode.PARTIES_STATEMENT)
  @ApiOperation({ summary: 'Get running-balance account statement for a party' })
  getPartyStatement(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartyStatementQueryDto,
  ) {
    return this.debtsQuery.getPartyStatement(id, query);
  }

  @Get('payment-transactions')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'List unified receipt and payment transactions' })
  listPaymentTransactions(@Query() query: ListPaymentTransactionsQueryDto) {
    return this.debtsQuery.listPaymentTransactions(query);
  }
}
