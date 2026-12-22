import { Module } from '@nestjs/common';
import { CashboxModule } from '../cashbox/cashbox.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ExpensesService } from './application/expenses.service.js';
import { ExpenseCategoriesController } from './presentation/controllers/expense-categories.controller.js';
import { ExpensesController } from './presentation/controllers/expenses.controller.js';

@Module({
  imports: [IdentityModule, CashboxModule],
  controllers: [ExpenseCategoriesController, ExpensesController],
  providers: [ExpensesService],
  exports: [ExpensesService],
})
export class ExpensesModule {}
