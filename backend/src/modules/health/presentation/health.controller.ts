import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Check API service health status' })
  check() {
    return {
      status: 'ok',
      service: 'mini-accounting-api',
      timestamp: new Date().toISOString(),
    };
  }
}
