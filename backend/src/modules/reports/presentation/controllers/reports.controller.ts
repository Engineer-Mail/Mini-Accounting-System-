import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { normalizePagination } from '../../../../shared/application/dto/pagination.dto.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { ReportsUseCases } from '../../application/use-cases/reports.use-cases.js';
import {
  resolveAsOfDate,
  resolveReportDateRange,
} from '../../domain/rules/report.rules.js';
import {
  CashboxReportQueryDto,
  ExpensesIncomesReportQueryDto,
  InventoryReportQueryDto,
  LowStockReportQueryDto,
  PartyBalancesReportQueryDto,
  PurchasesReportQueryDto,
  SalesReportQueryDto,
} from '../dto/report-filters.dto.js';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsUseCases) {}

  @Get('sales')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Sales report (posted net totals + optional cancelled audit)' })
  async sales(@Query() query: SalesReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const range = resolveReportDateRange(query.from, query.to);
    const result = await this.reports.getSalesReport({
      from: range.from,
      to: range.to,
      customerId: query.customerId,
      productId: query.productId,
      includeCancelled: query.includeCancelled,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        cancelledRows: result.extra?.cancelledRows ?? [],
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('purchases')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Purchases report (posted net totals + optional cancelled audit)' })
  async purchases(@Query() query: PurchasesReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const range = resolveReportDateRange(query.from, query.to);
    const result = await this.reports.getPurchasesReport({
      from: range.from,
      to: range.to,
      supplierId: query.supplierId,
      productId: query.productId,
      includeCancelled: query.includeCancelled,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        cancelledRows: result.extra?.cancelledRows ?? [],
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('expenses-incomes')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Expenses and other income report' })
  async expensesIncomes(@Query() query: ExpensesIncomesReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const range = resolveReportDateRange(query.from, query.to);
    const result = await this.reports.getExpensesIncomeReport({
      from: range.from,
      to: range.to,
      type: query.type,
      search: pag.search,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('customer-balances')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Customer receivable balances report' })
  async customerBalances(@Query() query: PartyBalancesReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const asOf = resolveAsOfDate(query.asOf);
    const result = await this.reports.getCustomerBalancesReport({
      asOf,
      search: pag.search,
      onlyWithBalance: query.onlyWithBalance,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('supplier-balances')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Supplier payable balances report' })
  async supplierBalances(@Query() query: PartyBalancesReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const asOf = resolveAsOfDate(query.asOf);
    const result = await this.reports.getSupplierBalancesReport({
      asOf,
      search: pag.search,
      onlyWithBalance: query.onlyWithBalance,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('cashbox')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Cashbox opening, movements, and closing balance report' })
  async cashbox(@Query() query: CashboxReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const range = resolveReportDateRange(query.from, query.to);
    const result = await this.reports.getCashboxReport({
      from: range.from,
      to: range.to,
      direction: query.direction,
      sourceType: query.sourceType,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('inventory')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Inventory status, movements, and management valuation report' })
  async inventory(@Query() query: InventoryReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const range = resolveReportDateRange(query.from, query.to);
    const result = await this.reports.getInventoryReport({
      from: range.from,
      to: range.to,
      categoryId: query.categoryId,
      productId: query.productId,
      search: pag.search,
      isActive: query.isActive,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }

  @Get('low-stock')
  @RequirePermissions(PermissionCode.REPORTS_VIEW)
  @ApiOperation({ summary: 'Low-stock / reorder-level report' })
  async lowStock(@Query() query: LowStockReportQueryDto) {
    const pag = normalizePagination({
      page: query.page,
      limit: query.limit ?? 50,
      search: query.search,
    });
    const result = await this.reports.getLowStockReport({
      categoryId: query.categoryId,
      search: pag.search,
      page: pag.page,
      limit: pag.limit,
    });
    return {
      data: {
        header: result.header,
        summary: result.summary,
        rows: result.rows,
        disclaimer: result.disclaimer,
      },
      meta: result.pagination,
    };
  }
}
