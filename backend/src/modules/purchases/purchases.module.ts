import { Module } from '@nestjs/common';
import { CashboxModule } from '../cashbox/cashbox.module.js';
import { DebtsModule } from '../debts/debts.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { PurchasesService } from './application/purchases.service.js';
import { PurchaseInvoicesController } from './presentation/controllers/purchase-invoices.controller.js';
import { SupplierPaymentsController } from './presentation/controllers/supplier-payments.controller.js';

@Module({
  imports: [IdentityModule, InventoryModule, CashboxModule, DebtsModule],
  controllers: [PurchaseInvoicesController, SupplierPaymentsController],
  providers: [PurchasesService],
  exports: [PurchasesService],
})
export class PurchasesModule {}
