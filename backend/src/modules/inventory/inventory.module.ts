import { Module } from '@nestjs/common';
import { InventoryLedgerService } from './application/inventory-ledger.service.js';

@Module({
  providers: [InventoryLedgerService],
  exports: [InventoryLedgerService],
})
export class InventoryModule {}
