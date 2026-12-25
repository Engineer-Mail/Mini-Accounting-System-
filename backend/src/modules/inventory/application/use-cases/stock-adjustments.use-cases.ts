import { Inject, Injectable } from '@nestjs/common';
import type { PaginatedResult } from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import type { StockAdjustmentView } from '../../domain/entities/inventory.entities.js';
import {
  STOCK_ADJUSTMENT_REPOSITORY,
  type ListStockAdjustmentsFilter,
  type SaveStockAdjustmentInput,
  type StockAdjustmentRepository,
} from '../../domain/repositories/inventory.repository.js';

@Injectable()
export class StockAdjustmentsUseCases {
  constructor(
    @Inject(STOCK_ADJUSTMENT_REPOSITORY)
    private readonly repo: StockAdjustmentRepository,
  ) {}

  list(
    filter: ListStockAdjustmentsFilter,
  ): Promise<PaginatedResult<StockAdjustmentView>> {
    return this.repo.list(filter);
  }

  async getById(id: string): Promise<StockAdjustmentView> {
    const found = await this.repo.getById(id);
    if (!found) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على تسوية المخزون المطلوبة',
        404,
      );
    }
    return found;
  }

  createDraft(
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    return this.repo.createDraft(input, actorUserId, requestId);
  }

  updateDraft(
    id: string,
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    return this.repo.updateDraft(id, input, actorUserId, requestId);
  }

  post(
    id: string,
    actorUserId: string,
    requestId: string | null,
    idempotencyKey?: string,
  ): Promise<StockAdjustmentView> {
    return this.repo.post(id, actorUserId, requestId, idempotencyKey);
  }

  cancel(
    id: string,
    reason: string,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    return this.repo.cancel(id, reason, actorUserId, requestId);
  }
}
