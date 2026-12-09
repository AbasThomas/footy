import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { Request } from 'express';

type AuthedRequest = Request & { user: { userId: string } };

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @Get('me')
  me(@Req() req: AuthedRequest) {
    return this.prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        profile: true,
        subscription: true,
        favourites: { include: { team: true, competition: true } },
      },
    });
  }

  @Put('me/profile')
  updateProfile(
    @Req() req: AuthedRequest,
    @Body() body: { displayName?: string; bio?: string; country?: string; avatarUrl?: string },
  ) {
    return this.prisma.userProfile.upsert({
      where: { userId: req.user.userId },
      update: {
        displayName: body.displayName,
        bio: body.bio,
        country: body.country,
      },
      create: {
        userId: req.user.userId,
        displayName: body.displayName,
        bio: body.bio,
        country: body.country,
      },
    });
  }

  // ── Favourites ────────────────────────────────────────────────────

  @Get('me/favourites')
  favourites(@Req() req: AuthedRequest) {
    return this.prisma.userFavourite.findMany({
      where: { userId: req.user.userId },
      include: { team: true, competition: true },
    });
  }

  @Post('me/favourites')
  async addFavourite(
    @Req() req: AuthedRequest,
    @Body()
    body: {
      teamSlug?: string;
      competitionSlug?: string;
      teamName?: string;
      teamLogo?: string;
      teamCountry?: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      let teamId: string | undefined;
      let competitionId: string | undefined;
      if (body.teamSlug) {
        const team = await tx.team.findUnique({ where: { slug: body.teamSlug } });
        teamId = team?.id;
      } else if (body.teamName) {
        // Provider teams may not be synced yet — find by name or create a stub.
        const slug = body.teamName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const existing = await tx.team.findFirst({
          where: { OR: [{ slug }, { name: { equals: body.teamName, mode: 'insensitive' } }] },
        });
        if (existing) {
          teamId = existing.id;
        } else {
          const created = await tx.team.create({
            data: {
              name: body.teamName,
              slug,
              logoUrl: body.teamLogo,
              country: body.teamCountry,
            },
          });
          teamId = created.id;
        }
      }
      if (body.competitionSlug) {
        const comp = await tx.competition.findUnique({ where: { slug: body.competitionSlug } });
        competitionId = comp?.id;
      }
      if (!teamId && !competitionId) {
        return { error: 'teamSlug/teamName or competitionSlug required' };
      }
      const existing = await tx.userFavourite.findFirst({
        where: { userId: req.user.userId, teamId, competitionId },
      });
      if (existing) return existing;
      return tx.userFavourite.create({
        data: { userId: req.user.userId, teamId, competitionId },
      });
    });
  }

  @Delete('me/favourites/:id')
  removeFavourite(@Req() req: AuthedRequest, @Param('id') id: string) {
    return this.prisma.userFavourite.deleteMany({
      where: { id, userId: req.user.userId },
    });
  }

  // ── Watch history ─────────────────────────────────────────────────

  @Get('me/history')
  history(@Req() req: AuthedRequest) {
    return this.prisma.watchHistory.findMany({
      where: { userId: req.user.userId },
      include: {
        fixture: {
          include: {
            homeTeam: true,
            awayTeam: true,
            competition: true,
          },
        },
      },
      orderBy: { watchedAt: 'desc' },
      take: 50,
    });
  }

  @Post('me/history/:fixtureId')
  async addHistory(@Req() req: AuthedRequest, @Param('fixtureId') fixtureId: string) {
    const fixture = await this.prisma.fixture.findFirst({
      where: { OR: [{ id: fixtureId }, { ref: fixtureId }] },
      select: { id: true },
    });
    if (!fixture) return { error: 'fixture not found' };
    return this.prisma.watchHistory.upsert({
      where: { userId_fixtureId: { userId: req.user.userId, fixtureId: fixture.id } },
      update: { watchedAt: new Date() },
      create: { userId: req.user.userId, fixtureId: fixture.id },
    });
  }

  // ── Notifications ─────────────────────────────────────────────────

  @Get('me/notifications')
  notifications(@Req() req: AuthedRequest, @Query('unread') unread?: string) {
    return this.prisma.notification.findMany({
      where: { userId: req.user.userId, ...(unread === 'true' ? { read: false } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Post('me/notifications/:id/read')
  markRead(@Req() req: AuthedRequest, @Param('id') id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId: req.user.userId },
      data: { read: true },
    });
  }

  @Post('me/notifications/read-all')
  markAllRead(@Req() req: AuthedRequest) {
    return this.prisma.notification.updateMany({
      where: { userId: req.user.userId, read: false },
      data: { read: true },
    });
  }
}
