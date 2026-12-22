import { Injectable } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { promisify } from 'node:util';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import type {
  BackupEnginePort,
  CreatedDumpArtifact,
  InspectedDumpArtifact,
} from '../../application/ports/backup-engine.port.js';
import type {
  BackupManifest,
  PostRestoreVerification,
} from '../../domain/entities/backup.entities.js';
import {
  assertArchiveContainsRequiredTables,
  sanitizeLocalPath,
} from '../../domain/rules/backup.rules.js';

const execFileAsync = promisify(execFile);

interface PgConnectionConfig {
  host: string;
  port: string;
  database: string;
  user: string;
  password: string;
}

@Injectable()
export class PostgresBackupEngine implements BackupEnginePort {
  constructor(private readonly prisma: PrismaService) {}

  getDefaultBackupDirectory(): string {
    return path.resolve(process.env.BACKUP_ROOT?.trim() || './var/backups');
  }

  private resolveBinary(name: 'pg_dump' | 'pg_restore'): string {
    const ext = process.platform === 'win32' ? '.exe' : '';
    const binDir = process.env.PG_BIN_PATH?.trim();
    if (binDir) {
      return path.join(binDir, `${name}${ext}`);
    }
    return `${name}${ext}`;
  }

  private parseDatabaseUrl(): PgConnectionConfig {
    const raw = process.env.DATABASE_URL;
    if (!raw) {
      throw new DomainError(
        ErrorCode.BACKUP_EXECUTION_FAILED,
        'إعدادات الاتصال بقاعدة البيانات غير مهيأة على الخادم',
        500,
      );
    }
    try {
      const parsed = new URL(raw);
      return {
        host: parsed.hostname || 'localhost',
        port: parsed.port || '5432',
        database: parsed.pathname.replace(/^\//, ''),
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
      };
    } catch {
      throw new DomainError(
        ErrorCode.BACKUP_EXECUTION_FAILED,
        'تعذر قراءة إعدادات قاعدة البيانات لإجراء النسخ الاحتياطي',
        500,
      );
    }
  }

  private async computeSha256(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = createHash('sha256');
      const stream = createReadStream(filePath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  async ensureWritableDirectory(dirPath: string): Promise<string> {
    const resolved = sanitizeLocalPath(dirPath);
    try {
      await fs.mkdir(resolved, { recursive: true });
      const probeFile = path.join(resolved, `.write-probe-${Date.now()}.tmp`);
      await fs.writeFile(probeFile, 'ok');
      await fs.unlink(probeFile);
      return resolved;
    } catch {
      throw new DomainError(
        ErrorCode.BACKUP_PATH_NOT_WRITABLE,
        'المسار المحدد غير موجود أو لا يملك الخادم صلاحية الكتابة فيه',
        422,
        { destinationPath: resolved },
      );
    }
  }

  async getLatestMigrationName(): Promise<string | null> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ migration_name: string }>>`
        SELECT "migration_name"
        FROM "_prisma_migrations"
        WHERE "finished_at" IS NOT NULL
        ORDER BY "finished_at" DESC
        LIMIT 1
      `;
      return rows[0]?.migration_name ?? null;
    } catch {
      return null;
    }
  }

  async createDump(
    destinationDir: string,
    fileName: string,
    appVersion: string,
    schemaMigration: string | null,
  ): Promise<CreatedDumpArtifact> {
    const safeDir = await this.ensureWritableDirectory(destinationDir);
    const finalPath = path.join(safeDir, fileName);
    const tempPath = `${finalPath}.tmp`;
    const metaPath = `${finalPath}.meta.json`;
    const pg = this.parseDatabaseUrl();

    try {
      await execFileAsync(
        this.resolveBinary('pg_dump'),
        [
          '--format=custom',
          '--compress=6',
          '--no-owner',
          '--no-privileges',
          '-h',
          pg.host,
          '-p',
          pg.port,
          '-U',
          pg.user,
          '-d',
          pg.database,
          '-f',
          tempPath,
        ],
        {
          env: { ...process.env, PGPASSWORD: pg.password },
          timeout: 5 * 60 * 1000,
        },
      );

      // Verify archive integrity immediately before claiming success (FR-069 & ACCOUNTING_LOGIC.md §12)
      const { stdout: toc } = await execFileAsync(
        this.resolveBinary('pg_restore'),
        ['--list', tempPath],
        { timeout: 60 * 1000 },
      );
      assertArchiveContainsRequiredTables(toc);

      const stat = await fs.stat(tempPath);
      const sha256 = await this.computeSha256(tempPath);

      await fs.rename(tempPath, finalPath);

      const manifest: BackupManifest = {
        formatVersion: '1.0',
        appVersion,
        schemaMigration,
        createdAt: new Date().toISOString(),
        fileName,
        fileSizeBytes: stat.size,
        sha256,
      };
      await fs.writeFile(metaPath, JSON.stringify(manifest, null, 2), 'utf8');

      return {
        fileName,
        filePath: finalPath,
        fileSizeBytes: stat.size,
        checksumSha256: sha256,
        manifest,
      };
    } catch (err) {
      await fs.unlink(tempPath).catch(() => undefined);
      if (err instanceof DomainError) throw err;
      const errCode = (err as NodeJS.ErrnoException)?.code;
      if (errCode === 'ENOENT') {
        throw new DomainError(
          ErrorCode.BACKUP_EXECUTION_FAILED,
          'أدوات النسخ الاحتياطي لقاعدة البيانات (pg_dump/pg_restore) غير متوفرة على الخادم. تحقق من إعداد PG_BIN_PATH.',
          500,
        );
      }
      throw new DomainError(
        ErrorCode.BACKUP_EXECUTION_FAILED,
        'فشلت عملية إنشاء النسخة الاحتياطية لقاعدة البيانات',
        500,
      );
    }
  }

  async inspectDump(filePath: string): Promise<InspectedDumpArtifact> {
    const resolved = sanitizeLocalPath(filePath);

    let stat: Awaited<ReturnType<typeof fs.stat>>;
    try {
      stat = await fs.stat(resolved);
      if (!stat.isFile() || stat.size === 0) {
        throw new Error('empty');
      }
    } catch {
      throw new DomainError(
        ErrorCode.BACKUP_FILE_INVALID,
        'ملف النسخة الاحتياطية غير موجود أو فارغ',
        422,
      );
    }

    const sha256 = await this.computeSha256(resolved);

    let manifest: BackupManifest | null = null;
    let checksumVerified = false;
    try {
      const rawMeta = await fs.readFile(`${resolved}.meta.json`, 'utf8');
      manifest = JSON.parse(rawMeta) as BackupManifest;
      if (manifest.sha256 && manifest.sha256 !== sha256) {
        throw new DomainError(
          ErrorCode.BACKUP_FILE_INVALID,
          'ملف النسخة الاحتياطية تالف ولا يطابق بصمة التحقق (SHA-256)',
          422,
        );
      }
      checksumVerified = Boolean(manifest.sha256);
    } catch (err) {
      if (err instanceof DomainError) throw err;
      manifest = null;
    }

    try {
      const { stdout: toc } = await execFileAsync(
        this.resolveBinary('pg_restore'),
        ['--list', resolved],
        { timeout: 60 * 1000 },
      );
      const tables = assertArchiveContainsRequiredTables(toc);
      return {
        fileName: path.basename(resolved),
        filePath: resolved,
        fileSizeBytes: stat.size,
        checksumSha256: sha256,
        checksumVerified,
        manifest,
        tables,
      };
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError(
        ErrorCode.BACKUP_FILE_INVALID,
        'الملف المحدد ليس ملف نسخة احتياطية صالح لقاعدة بيانات النظام',
        422,
      );
    }
  }

  async executeRestore(filePath: string): Promise<void> {
    const resolved = sanitizeLocalPath(filePath);
    const pg = this.parseDatabaseUrl();

    await this.prisma.$disconnect();

    try {
      await execFileAsync(
        this.resolveBinary('pg_restore'),
        [
          '--clean',
          '--if-exists',
          '--single-transaction',
          '--exit-on-error',
          '--no-owner',
          '--no-privileges',
          '-h',
          pg.host,
          '-p',
          pg.port,
          '-U',
          pg.user,
          '-d',
          pg.database,
          resolved,
        ],
        {
          env: { ...process.env, PGPASSWORD: pg.password },
          timeout: 10 * 60 * 1000,
        },
      );
    } catch {
      throw new DomainError(
        ErrorCode.BACKUP_EXECUTION_FAILED,
        'فشلت عملية استعادة قاعدة البيانات ولم يتم استبدال البيانات بنجاح',
        500,
      );
    } finally {
      await this.prisma.$connect();
    }
  }

  async verifyRestoredDatabase(): Promise<PostRestoreVerification> {
    try {
      const [latestMigration, usersCount, productsCount, cashboxesCount, store] =
        await Promise.all([
          this.getLatestMigrationName(),
          this.prisma.user.count(),
          this.prisma.product.count(),
          this.prisma.cashbox.count(),
          this.prisma.storeSettings.findFirst(),
        ]);

      if (usersCount === 0) {
        throw new Error('Restored database has no users');
      }

      return {
        databaseReachable: true,
        latestMigration,
        usersCount,
        productsCount,
        cashboxesCount,
        storeName: store?.storeName ?? null,
      };
    } catch {
      throw new DomainError(
        ErrorCode.RESTORE_VERIFICATION_FAILED,
        'فشل التحقق من سلامة البيانات بعد الاستعادة',
        500,
      );
    }
  }
}
