import { Inject, Injectable } from '@nestjs/common';
import {
  REPORTS_REPOSITORY,
  type CashboxReportFilter,
  type ExpensesIncomeReportFilter,
  type InventoryReportFilter,
  type LowStockReportFilter,
  type PartyBalancesReportFilter,
  type PurchasesReportFilter,
  type ReportsRepository,
  type SalesReportFilter,
} from '../../domain/repositories/reports.repository.js';

@Injectable()
export class ReportsUseCases {
  constructor(
    @Inject(REPORTS_REPOSITORY)
    private readonly repo: ReportsRepository,
  ) {}

  getSalesReport(filter: SalesReportFilter) {
    return this.repo.getSalesReport(filter);
  }

  getPurchasesReport(filter: PurchasesReportFilter) {
    return this.repo.getPurchasesReport(filter);
  }

  getExpensesIncomeReport(filter: ExpensesIncomeReportFilter) {
    return this.repo.getExpensesIncomeReport(filter);
  }

  getCustomerBalancesReport(filter: PartyBalancesReportFilter) {
    return this.repo.getCustomerBalancesReport(filter);
  }

  getSupplierBalancesReport(filter: PartyBalancesReportFilter) {
    return this.repo.getSupplierBalancesReport(filter);
  }

  getCashboxReport(filter: CashboxReportFilter) {
    return this.repo.getCashboxReport(filter);
  }

  getInventoryReport(filter: InventoryReportFilter) {
    return this.repo.getInventoryReport(filter);
  }

  getLowStockReport(filter: LowStockReportFilter) {
    return this.repo.getLowStockReport(filter);
  }

  getDailySalesPurchasesSeries(from: Date, to: Date) {
    return this.repo.getDailySalesPurchasesSeries(from, to);
  }
}
