import { Module } from '@nestjs/common';
import { ReportsModule } from '../reports/reports.module.js';
import { GetDashboardSummaryUseCase } from './application/use-cases/get-dashboard-summary.use-case.js';
import { DashboardController } from './presentation/controllers/dashboard.controller.js';

@Module({
  imports: [ReportsModule],
  controllers: [DashboardController],
  providers: [GetDashboardSummaryUseCase],
  exports: [GetDashboardSummaryUseCase],
})
export class DashboardModule {}
