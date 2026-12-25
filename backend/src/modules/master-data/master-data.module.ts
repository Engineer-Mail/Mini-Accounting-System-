import { Module } from '@nestjs/common';
import { DebtsModule } from '../debts/debts.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { MasterDataService } from './application/master-data.service.js';
import { CategoriesController } from './presentation/controllers/categories.controller.js';
import { PartiesController } from './presentation/controllers/parties.controller.js';
import { ProductsController } from './presentation/controllers/products.controller.js';
import { UnitsController } from './presentation/controllers/units.controller.js';

@Module({
  imports: [IdentityModule, InventoryModule, DebtsModule],
  controllers: [
    CategoriesController,
    UnitsController,
    ProductsController,
    PartiesController,
  ],
  providers: [MasterDataService],
  exports: [MasterDataService],
})
export class MasterDataModule {}
