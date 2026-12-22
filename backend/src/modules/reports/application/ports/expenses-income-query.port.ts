import type {
  ExpensesIncomeReportRow,
  ExpensesIncomeReportSummary,
} from '../../domain/entities/report.entities.js';

export const EXPENSES_INCOME_QUERY_PORT = Symbol('EXPENSES_INCOME_QUERY_PORT');

export interface ExpensesIncomeQueryFilter {
  from: Date;
  to: Date;
  type?: 'ALL' | 'EXPENSE' | 'OTHER_INCOME';
  search?: string;
  page: number;
  limit: number;
}

export interface ExpensesIncomeQueryResult {
  summary: ExpensesIncomeReportSummary;
  rows: ExpensesIncomeReportRow[];
  total: number;
}

/**
 * Application port decoupling Reports/Dashboard from Teammate 3's expenses &
 * other_incomes tables. The current Prisma adapter reconciles directly against
 * posted non-reversed CashboxTransaction rows (sourceType EXPENSE/OTHER_INCOME)
 * and can be seamlessly enriched once dedicated category tables are migrated.
 */
export interface ExpensesIncomeQueryPort {
  query(filter: ExpensesIncomeQueryFilter): Promise<ExpensesIncomeQueryResult>;
}
