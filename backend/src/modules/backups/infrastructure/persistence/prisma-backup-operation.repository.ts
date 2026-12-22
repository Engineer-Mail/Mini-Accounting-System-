import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  type PaginatedResult,
} from '../../../../shared/application/dto/pagination.dto.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import type { BackupOperationView } from '../../domain/entities/backup.entities.js';
import type {
  BackupOperationRepository,
  CreateBackupOperationRecord,
  UpdateBackupOperationRecord,
} from '../../domain/repositories/backup-operation.repository.js';

@Injectable()
export class PrismaBackupOperationRepository
  implements BackupOperationRepository
{
  constructor(private readonly prisma: PrismaService) {}

  private mapRow(row: {
    id: string;
    operationType: 'CREATE' | 'RESTORE';
    status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
    fileName: string;
    filePath: string;
    fileSizeBytes: bigint | null;
    checksumSha256: string | null;
    appVersion: string | null;
    schemaMigration: string | null;
    safetyBackupId: string | null;
    startedAt: Date;
    completedAt: Date | null;
    initiatedBy: string;
    initiator?: { displayName: string } | null;
    errorCode: string | null;
    errorMessage: string | null;
  }): BackupOperationView {
    return {
      id: row.id,
      operationType: row.operationType,
      status: row.status,
      fileName: row.fileName,
      filePath: row.filePath,
      fileSizeBytes:
        row.fileSizeBytes !== null ? Number(row.fileSizeBytes) : null,
      checksumSha256: row.checksumSha256,
      appVersion: row.appVersion,
      schemaMigration: row.schemaMigration,
      safetyBackupId: row.safetyBackupId,
      startedAt: row.startedAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null,
      initiatedBy: row.initiatedBy,
      initiatedByName: row.initiator?.displayName ?? null,
      errorCode: row.errorCode,
      errorMessage: row.errorMessage,
    };
  }

  async create(
    data: CreateBackupOperationRecord,
  ): Promise<BackupOperationView> {
    const saved = await this.prisma.backupOperation.create({
      data: {
        operationType: data.operationType,
        status: data.status,
        fileName: data.fileName,
        filePath: data.filePath,
        appVersion: data.appVersion ?? null,
        schemaMigration: data.schemaMigration ?? null,
        safetyBackupId: data.safetyBackupId ?? null,
        initiatedBy: data.initiatedBy,
      },
      include: { initiator: { select: { displayName: true } } },
    });
    return this.mapRow(saved);
  }

  async update(
    id: string,
    data: UpdateBackupOperationRecord,
  ): Promise<BackupOperationView> {
    const saved = await this.prisma.backupOperation.update({
      where: { id },
      data: {
        status: data.status,
        fileSizeBytes:
          data.fileSizeBytes !== undefined
            ? data.fileSizeBytes !== null
              ? BigInt(data.fileSizeBytes)
              : null
            : undefined,
        checksumSha256: data.checksumSha256,
        schemaMigration: data.schemaMigration,
        safetyBackupId: data.safetyBackupId,
        completedAt: data.completedAt,
        errorCode: data.errorCode,
        errorMessage: data.errorMessage,
        metadata:
          data.metadata !== undefined
            ? (data.metadata as Prisma.InputJsonValue)
            : undefined,
      },
      include: { initiator: { select: { displayName: true } } },
    });
    return this.mapRow(saved);
  }

  async findById(id: string): Promise<BackupOperationView | null> {
    const row = await this.prisma.backupOperation.findUnique({
      where: { id },
      include: { initiator: { select: { displayName: true } } },
    });
    return row ? this.mapRow(row) : null;
  }

  async list(
    page: number,
    limit: number,
  ): Promise<PaginatedResult<BackupOperationView>> {
    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      this.prisma.backupOperation.findMany({
        include: { initiator: { select: { displayName: true } } },
        orderBy: { startedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.backupOperation.count(),
    ]);

    return {
      items: rows.map((r) => this.mapRow(r)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async hasRunningOperation(): Promise<boolean> {
    const count = await this.prisma.backupOperation.count({
      where: { status: 'RUNNING' },
    });
    return count > 0;
  }
}
