import type { Prisma } from '@prisma/client';

export const AUDIT_WRITER = Symbol('AUDIT_WRITER');

export interface AuditEvent {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  reason?: string | null;
  requestId?: string | null;
}

export interface AuditWriter {
  write(event: AuditEvent, tx?: Prisma.TransactionClient): Promise<void>;
}
