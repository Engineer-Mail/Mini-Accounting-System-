import { Module } from '@nestjs/common';
import { CashboxModule } from '../cashbox/cashbox.module.js';
import { DebtsModule } from '../debts/debts.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { SalesService } from './application/sales.service.js';
import { CustomerReceiptsController } from './presentation/controllers/customer-receipts.controller.js';
import { SalesInvoicesController } from './presentation/controllers/sales-invoices.controller.js';

@Module({
  imports: [IdentityModule, InventoryModule, CashboxModule, DebtsModule],
  controllers: [SalesInvoicesController, CustomerReceiptsController],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
