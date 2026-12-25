import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { BackupsModule } from './modules/backups/backups.module.js';
import { CashboxModule } from './modules/cashbox/cashbox.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { DebtsModule } from './modules/debts/debts.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { LookupsModule } from './modules/lookups/lookups.module.js';
import { MasterDataModule } from './modules/master-data/master-data.module.js';
import { OtherIncomeModule } from './modules/other-income/other-income.module.js';
import { PurchasesModule } from './modules/purchases/purchases.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { SalesModule } from './modules/sales/sales.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { JwtAuthGuard } from './modules/identity/presentation/guards/jwt-auth.guard.js';
import { PermissionsGuard } from './modules/identity/presentation/guards/permissions.guard.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    IdentityModule,
    HealthModule,
    InventoryModule,
    CashboxModule,
    ExpensesModule,
    OtherIncomeModule,
    DebtsModule,
    LookupsModule,
    MasterDataModule,
    AuditModule,
    SalesModule,
    PurchasesModule,
    SettingsModule,
    ReportsModule,
    DashboardModule,
    BackupsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
