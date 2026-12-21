import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import type {
  AuditEvent,
  AuditWriter,
} from '../../application/ports/audit-writer.port.js';

@Injectable()
export class PrismaAuditWriter implements AuditWriter {
  constructor(private readonly prisma: PrismaService) {}

  async write(event: AuditEvent, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;
    await client.auditLog.create({
      data: {
        actorUserId: event.actorUserId,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        beforeData: (event.beforeData ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        afterData: (event.afterData ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        reason: event.reason ?? null,
        requestId: event.requestId ?? null,
      },
    });
  }
}
