import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createReadStream, existsSync } from 'node:fs';
import {
  normalizePagination,
  PaginationQueryDto,
} from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import type { RequestWithId } from '../../../../shared/presentation/interceptors/request-id.interceptor.js';
import type { AccessTokenPayload } from '../../../identity/application/ports/token-service.port.js';
import { PermissionCode } from '../../../identity/domain/enums/permission.enum.js';
import { CurrentUser } from '../../../identity/presentation/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../identity/presentation/decorators/require-permissions.decorator.js';
import { BackupsUseCases } from '../../application/use-cases/backups.use-cases.js';
import {
  CreateBackupDto,
  ExecuteRestoreDto,
  ValidateRestoreDto,
} from '../dto/backup.dto.js';

@ApiTags('Backups')
@ApiBearerAuth()
@Controller('backups')
export class BackupsController {
  constructor(private readonly backups: BackupsUseCases) {}

  @Get('default-path')
  @RequirePermissions(PermissionCode.BACKUP_CREATE)
  @ApiOperation({ summary: 'Get configured default local backup directory' })
  getDefaultPath() {
    return this.backups.getDefaultPath();
  }

  @Get()
  @RequirePermissions(PermissionCode.BACKUP_CREATE)
  @ApiOperation({ summary: 'List backup and restore operation history' })
  async list(@Query() query: PaginationQueryDto) {
    const pag = normalizePagination(query);
    const result = await this.backups.list(pag.page, pag.limit);
    return { data: result.items, meta: result.meta };
  }

  @Get(':id')
  @RequirePermissions(PermissionCode.BACKUP_CREATE)
  @ApiOperation({ summary: 'Get status and metadata of a backup/restore operation' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.backups.getById(id);
  }

  @Get(':id/download')
  @RequirePermissions(PermissionCode.BACKUP_CREATE)
  @ApiOperation({ summary: 'Download a completed backup archive file' })
  async download(@Param('id', ParseUUIDPipe) id: string) {
    const op = await this.backups.getById(id);
    if (
      op.operationType !== 'CREATE' ||
      op.status !== 'SUCCEEDED' ||
      !existsSync(op.filePath)
    ) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'ملف النسخة الاحتياطية غير متوفر للتحميل',
        404,
      );
    }
    const stream = createReadStream(op.filePath);
    return new StreamableFile(stream, {
      type: 'application/octet-stream',
      disposition: `attachment; filename="${op.fileName}"`,
    });
  }

  @Post()
  @RequirePermissions(PermissionCode.BACKUP_CREATE)
  @ApiOperation({ summary: 'Create and verify a full PostgreSQL backup' })
  create(
    @Body() dto: CreateBackupDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.backups.createBackup(
      dto.destinationPath,
      actor.sub,
      req.requestId ?? null,
    );
  }

  @Post('validate-restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.BACKUP_RESTORE)
  @ApiOperation({
    summary: 'Step 1 of restore: validate archive integrity and return replacement warning',
  })
  validateRestore(@Body() dto: ValidateRestoreDto) {
    return this.backups.validateRestore(dto);
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PermissionCode.BACKUP_RESTORE)
  @ApiOperation({
    summary:
      'Step 2 of restore: create safety backup, execute transactional restore, and verify DB',
  })
  restore(
    @Body() dto: ExecuteRestoreDto,
    @CurrentUser() actor: AccessTokenPayload,
    @Req() req: RequestWithId,
  ) {
    return this.backups.executeRestore(dto, actor.sub, req.requestId ?? null);
  }
}
