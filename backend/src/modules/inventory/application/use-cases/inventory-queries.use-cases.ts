import { Inject, Injectable } from '@nestjs/common';
import type { PaginatedResult } from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import type {
  InventoryBalanceView,
  InventoryMovementView,
  InventoryReconciliationSummary,
  LowStockItemView,
} from '../../domain/entities/inventory.entities.js';
import {
  INVENTORY_QUERY_REPOSITORY,
  type InventoryQueryRepository,
  type ListInventoryBalancesFilter,
  type ListInventoryMovementsFilter,
  type ListLowStockFilter,
} from '../../domain/repositories/inventory.repository.js';

@Injectable()
export class InventoryQueriesUseCases {
  constructor(
    @Inject(INVENTORY_QUERY_REPOSITORY)
    private readonly queryRepo: InventoryQueryRepository,
  ) {}

  listBalances(
    filter: ListInventoryBalancesFilter,
  ): Promise<PaginatedResult<InventoryBalanceView>> {
    return this.queryRepo.listBalances(filter);
  }

  async getProductStock(productId: string): Promise<InventoryBalanceView> {
    const stock = await this.queryRepo.getProductStock(productId);
    if (!stock) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على المنتج المطلوب',
        404,
      );
    }
    return stock;
  }

  listMovements(
    filter: ListInventoryMovementsFilter,
  ): Promise<PaginatedResult<InventoryMovementView>> {
    return this.queryRepo.listMovements(filter);
  }

  async listProductMovements(
    productId: string,
    filter: Omit<ListInventoryMovementsFilter, 'productId'>,
  ): Promise<PaginatedResult<InventoryMovementView>> {
    await this.getProductStock(productId);
    return this.queryRepo.listMovements({ ...filter, productId });
  }

  listLowStock(
    filter: ListLowStockFilter,
  ): Promise<PaginatedResult<LowStockItemView>> {
    return this.queryRepo.listLowStock(filter);
  }

  reconcileAll(): Promise<InventoryReconciliationSummary> {
    return this.queryRepo.reconcileAll();
  }
}
