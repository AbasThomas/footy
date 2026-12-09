import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async check() {
    let db = 'down';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      db = 'up';
    } catch {
      /* ignore */
    }
    return {
      status: db === 'up' ? 'ok' : 'degraded',
      db,
      redis: process.env.REDIS_URL ? 'configured' : 'not-configured',
      timestamp: new Date().toISOString(),
    };
  }
}
