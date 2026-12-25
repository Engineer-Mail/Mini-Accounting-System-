import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  buildPaginationMeta,
  normalizePagination,
  PaginationQueryDto,
} from '../../../shared/application/dto/pagination.dto.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import { PermissionCode } from '../../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../../identity/presentation/decorators/require-permissions.decorator.js';

export class ListAuditLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  entityId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  actorUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PermissionCode.AUDIT_VIEW)
  @ApiOperation({ summary: 'Read-only append-only audit trail query' })
  async list(@Query() query: ListAuditLogsQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.AuditLogWhereInput = {};

    if (query.entityType?.trim()) {
      where.entityType = query.entityType.trim();
    }
    if (query.entityId) where.entityId = query.entityId;
    if (query.actorUserId) where.actorUserId = query.actorUserId;
    if (query.action?.trim()) {
      where.action = { contains: query.action.trim(), mode: 'insensitive' };
    }
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) {
        const end = new Date(query.to);
        if (query.to.length === 10) end.setUTCHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (pag.search) {
      where.OR = [
        { action: { contains: pag.search, mode: 'insensitive' } },
        { entityType: { contains: pag.search, mode: 'insensitive' } },
        { reason: { contains: pag.search, mode: 'insensitive' } },
        { requestId: { contains: pag.search, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, username: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: pag.skip,
        take: pag.limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        reason: row.reason,
        requestId: row.requestId,
        beforeData: row.beforeData,
        afterData: row.afterData,
        createdAt: row.createdAt.toISOString(),
        actor: row.actor
          ? {
              id: row.actor.id,
              username: row.actor.username,
              displayName: row.actor.displayName,
            }
          : null,
      })),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }
}
