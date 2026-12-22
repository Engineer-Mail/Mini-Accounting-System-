import { Module } from '@nestjs/common';
import { CashboxModule } from '../cashbox/cashbox.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { OtherIncomeService } from './application/other-income.service.js';
import { IncomeCategoriesController } from './presentation/controllers/income-categories.controller.js';
import { OtherIncomeController } from './presentation/controllers/other-income.controller.js';

@Module({
  imports: [IdentityModule, CashboxModule],
  controllers: [IncomeCategoriesController, OtherIncomeController],
  providers: [OtherIncomeService],
  exports: [OtherIncomeService],
})
export class OtherIncomeModule {}
