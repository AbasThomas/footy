import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('ads')
export class AdsController {
  constructor(private prisma: PrismaService) {}

  /** Public: active ads for a placement, within their flight dates. */
  @Get()
  async list(@Query('placement') placement?: string) {
    try {
      const now = new Date();
      return await this.prisma.advertisement.findMany({
        where: {
          active: true,
          ...(placement ? { placement } : {}),
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      });
    } catch {
      return [];
    }
  }
}
