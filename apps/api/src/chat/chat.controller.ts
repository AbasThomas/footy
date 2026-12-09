import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('chat')
export class ChatController {
  constructor(
    private chat: ChatService,
    private prisma: PrismaService,
  ) {}

  @Get('matches/:fixtureRef/history')
  async history(@Param('fixtureRef') fixtureRef: string, @Query('limit') limit?: string) {
    const room = await this.chat.ensureRoom(fixtureRef);
    if (!room) return { roomId: null, messages: [] };
    const messages = await this.chat.history(room.id, limit ? Number(limit) : 50);
    return { roomId: room.id, messages };
  }

  @Get('reports')
  @UseGuards(JwtAuthGuard)
  reports() {
    return this.prisma.chatReport.findMany({
      where: { resolved: false },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
