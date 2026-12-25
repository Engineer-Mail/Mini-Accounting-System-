import { Module } from '@nestjs/common';
import { ReportsUseCases } from './application/use-cases/reports.use-cases.js';
import { EXPENSES_INCOME_QUERY_PORT } from './application/ports/expenses-income-query.port.js';
import { REPORTS_REPOSITORY } from './domain/repositories/reports.repository.js';
import { PrismaExpensesIncomeQuery } from './infrastructure/persistence/prisma-expenses-income.query.js';
import { PrismaReportsRepository } from './infrastructure/persistence/prisma-reports.repository.js';
import { ReportsController } from './presentation/controllers/reports.controller.js';

@Module({
  controllers: [ReportsController],
  providers: [
    ReportsUseCases,
    {
      provide: EXPENSES_INCOME_QUERY_PORT,
      useClass: PrismaExpensesIncomeQuery,
    },
    {
      provide: REPORTS_REPOSITORY,
      useClass: PrismaReportsRepository,
    },
  ],
  exports: [ReportsUseCases],
})
export class ReportsModule {}
