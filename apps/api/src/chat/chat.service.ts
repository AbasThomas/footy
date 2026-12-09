import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ChatUser {
  userId?: string;
  username: string;
  avatarUrl?: string;
  role?: string;
}

const ROOM_PREFIX = 'match:';
export const roomName = (fixtureRef: string) => `${ROOM_PREFIX}${fixtureRef}`;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  // In-memory rate limit: userId/sid -> timestamps
  private timestamps = new Map<string, number[]>();

  constructor(private prisma: PrismaService) {}

  /** Ensure a ChatRoom exists for the given canonical fixture ref. */
  async ensureRoom(fixtureRef: string) {
    try {
      const fixture = await this.prisma.fixture.findFirst({
        where: { OR: [{ id: fixtureRef }, { ref: fixtureRef }] },
        select: { id: true },
      });
      if (!fixture) return null;

      return await this.prisma.chatRoom.upsert({
        where: { fixtureId: fixture.id },
        update: {},
        create: { fixtureId: fixture.id },
      });
    } catch (err) {
      this.logger.warn(`Chat room unavailable (DB down?): ${String(err)}`);
      return null;
    }
  }

  async getRoomState(fixtureRef: string) {
    const room = await this.ensureRoom(fixtureRef);
    return room ? { id: room.id, locked: room.locked, slowModeSeconds: room.slowModeSeconds } : null;
  }

  async history(roomId: string, limit = 50) {
    const messages = await this.prisma.chatMessage.findMany({
      where: { roomId, deleted: false },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { replies: { where: { deleted: false }, take: 3 } },
    });
    return messages.reverse();
  }

  async sendMessage(
    roomId: string,
    user: ChatUser,
    body: string,
    replyToId?: string,
  ) {
    const clean = body.trim().slice(0, 500);
    if (!clean) return null;

    const banned = user.userId
      ? await this.prisma.chatBan.findFirst({
          where: {
            userId: user.userId,
            AND: [
              { OR: [{ roomId: null }, { roomId }] },
              { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
            ],
          },
        })
      : null;
    if (banned) return { error: 'You are banned from this chat' };

    const message = await this.prisma.chatMessage.create({
      data: {
        roomId,
        userId: user.userId ?? null,
        username: user.username,
        avatarUrl: user.avatarUrl ?? null,
        body: clean,
        replyToId: replyToId ?? null,
      },
    });
    return message;
  }

  /** Simple sliding-window rate limit: max `max` messages per `windowMs`. */
  checkRateLimit(key: string, max = 5, windowMs = 10_000): boolean {
    const now = Date.now();
    const arr = (this.timestamps.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= max) {
      this.timestamps.set(key, arr);
      return false;
    }
    arr.push(now);
    this.timestamps.set(key, arr);
    return true;
  }

  async deleteMessage(messageId: string, moderatorId: string) {
    return this.prisma.chatMessage.update({
      where: { id: messageId },
      data: { deleted: true },
    });
  }

  async report(messageId: string, reporterId: string, reason: string, roomId?: string) {
    return this.prisma.chatReport.create({
      data: { messageId, reporterId, reason, roomId },
    });
  }

  async react(messageId: string, userId: string, emoji: string) {
    return this.prisma.chatReaction.upsert({
      where: {
        messageId_userId_emoji: { messageId, userId, emoji },
      },
      update: {},
      create: { messageId, userId, emoji },
    });
  }
}
