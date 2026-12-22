import type {
  BackupManifest,
  PostRestoreVerification,
} from '../../domain/entities/backup.entities.js';

export const BACKUP_ENGINE_PORT = Symbol('BACKUP_ENGINE_PORT');

export interface CreatedDumpArtifact {
  fileName: string;
  filePath: string;
  fileSizeBytes: number;
  checksumSha256: string;
  manifest: BackupManifest;
}

export interface InspectedDumpArtifact {
  fileName: string;
  filePath: string;
  fileSizeBytes: number;
  checksumSha256: string;
  checksumVerified: boolean;
  manifest: BackupManifest | null;
  tables: string[];
}

export interface BackupEnginePort {
  getDefaultBackupDirectory(): string;
  ensureWritableDirectory(dirPath: string): Promise<string>;
  getLatestMigrationName(): Promise<string | null>;
  createDump(
    destinationDir: string,
    fileName: string,
    appVersion: string,
    schemaMigration: string | null,
  ): Promise<CreatedDumpArtifact>;
  inspectDump(filePath: string): Promise<InspectedDumpArtifact>;
  executeRestore(filePath: string): Promise<void>;
  verifyRestoredDatabase(): Promise<PostRestoreVerification>;
}
