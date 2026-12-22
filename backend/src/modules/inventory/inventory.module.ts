import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { InventoryLedgerService } from './application/inventory-ledger.service.js';
import { InventoryQueriesUseCases } from './application/use-cases/inventory-queries.use-cases.js';
import { StockAdjustmentsUseCases } from './application/use-cases/stock-adjustments.use-cases.js';
import {
  INVENTORY_QUERY_REPOSITORY,
  STOCK_ADJUSTMENT_REPOSITORY,
} from './domain/repositories/inventory.repository.js';
import { PrismaInventoryQueryRepository } from './infrastructure/persistence/prisma-inventory-query.repository.js';
import { PrismaStockAdjustmentRepository } from './infrastructure/persistence/prisma-stock-adjustment.repository.js';
import { InventoryController } from './presentation/controllers/inventory.controller.js';
import { StockAdjustmentsController } from './presentation/controllers/stock-adjustments.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [InventoryController, StockAdjustmentsController],
  providers: [
    InventoryLedgerService,
    InventoryQueriesUseCases,
    StockAdjustmentsUseCases,
    {
      provide: INVENTORY_QUERY_REPOSITORY,
      useClass: PrismaInventoryQueryRepository,
    },
    {
      provide: STOCK_ADJUSTMENT_REPOSITORY,
      useClass: PrismaStockAdjustmentRepository,
    },
  ],
  exports: [
    InventoryLedgerService,
    InventoryQueriesUseCases,
    StockAdjustmentsUseCases,
  ],
})
export class InventoryModule {}
