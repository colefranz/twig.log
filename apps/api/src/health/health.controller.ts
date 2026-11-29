import { Controller, Get } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  @Get()
  get(): HealthStatus {
    return { status: 'ok' };
  }
}
