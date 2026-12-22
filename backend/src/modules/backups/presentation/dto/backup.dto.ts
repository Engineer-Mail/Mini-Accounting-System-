import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateBackupDto {
  @ApiPropertyOptional({
    example: 'D:\\Backups',
    description: 'Local destination directory (defaults to server BACKUP_ROOT)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  destinationPath?: string;
}

export class ValidateRestoreDto {
  @ApiPropertyOptional({ description: 'Existing backup operation UUID' })
  @IsOptional()
  @IsUUID()
  backupId?: string;

  @ApiPropertyOptional({
    example: 'D:\\Backups\\MiniAccounting_20261222_120000.dump',
    description: 'Local server path to backup file',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  backupFilePath?: string;
}

export class ExecuteRestoreDto extends ValidateRestoreDto {
  @ApiProperty({
    description:
      'Explicit confirmation acknowledging current database data will be replaced',
  })
  @IsBoolean()
  confirmation!: boolean;
}
