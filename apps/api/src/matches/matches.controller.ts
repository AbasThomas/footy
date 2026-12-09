import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MatchSyncService } from './match-sync.service';
import { FootballService } from '../football/football.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.guard';
import { PaymentsService } from '../payments/payments.service';
import type { Request } from 'express';

@Controller('matches')
export class MatchesController {
  constructor(
    private prisma: PrismaService,
    private sync: MatchSyncService,
    private football: FootballService,
    private payments: PaymentsService,
  ) {}

  private fixtureInclude() {
    return {
      competition: { select: { id: true, name: true, slug: true, logoUrl: true } },
      homeTeam: { select: { id: true, name: true, slug: true, shortName: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, slug: true, shortName: true, logoUrl: true } },
      streams: {
        where: { status: 'ACTIVE' as const },
        orderBy: { priority: 'asc' as const },
        select: {
          id: true,
          label: true,
          type: true,
          url: true,
          language: true,
          quality: true,
          region: true,
          priority: true,
          access: true,
          attribution: true,
        },
      },
    };
  }

  @Get()
  async list(
    @Query('date') date?: string,
    @Query('competitionId') competitionId?: string,
    @Query('teamId') teamId?: string,
    @Query('status') status?: string,
    @Query('live') live?: string,
  ) {
    const where: Record<string, unknown> = {};
    if (date) {
      const d = new Date(`${date}T00:00:00`);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      where.kickoffAt = { gte: d, lt: next };
    }
    if (competitionId) where.competitionId = competitionId;
    if (status) where.status = status.toUpperCase();
    if (live === 'true') where.status = { in: ['LIVE', 'HALFTIME'] };

    try {
      const fixtures = await this.prisma.fixture.findMany({
        where,
        include: this.fixtureInclude(),
        orderBy: { kickoffAt: 'asc' },
        take: 200,
      });

      // If DB is empty (never synced), fall back to live provider aggregation.
      if (fixtures.length === 0) {
        return this.football.getFixtures({
          date,
          competitionId,
          teamId,
          status: status as never,
          live: live === 'true',
        });
      }
      return fixtures;
    } catch {
      return this.football.getFixtures({
        date,
        competitionId,
        teamId,
        status: status as never,
        live: live === 'true',
      });
    }
  }

  @Get('live')
  async live() {
    try {
      const fixtures = await this.prisma.fixture.findMany({
        where: { status: { in: ['LIVE', 'HALFTIME'] } },
        include: this.fixtureInclude(),
        orderBy: { kickoffAt: 'asc' },
      });
      if (fixtures.length > 0) return fixtures;
    } catch {
      /* DB unavailable — fall through to providers */
    }
    return this.football.getLiveMatches();
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  async detail(
    @Param('id') id: string,
    @Req() req: Request & { user?: { userId: string; role?: string } },
  ) {
    // Accepts DB id or canonical provider ref ("apif-12345").
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let fixture: any = null;
    try {
      fixture = await this.prisma.fixture.findFirst({
        where: { OR: [{ id }, { ref: id }] },
        include: {
          ...this.fixtureInclude(),
          events: { orderBy: { minute: 'asc' } },
          statistics: true,
          chatRoom: { select: { id: true, locked: true, slowModeSeconds: true } },
        },
      });
    } catch {
      /* DB unavailable — use provider detail below */
    }

    if (!fixture) {
      // Fall back to provider detail for unsynced matches.
      const details = await this.football.getMatchDetails(id);
      if (!details) throw new NotFoundException('Match not found');
      let streams: unknown[] = [];
      try {
        streams = await this.prisma.streamingSource.findMany({
          where: { fixture: { ref: id }, status: 'ACTIVE' },
          orderBy: { priority: 'asc' },
        });
      } catch {
        /* DB unavailable */
      }
      return { ...details, dbId: null, streams };
    }

    // Enrich events/statistics from provider when DB has none.
    let events = fixture.events;
    let statistics = fixture.statistics;
    if (events.length === 0 && fixture.ref) {
      const details = await this.football.getMatchDetails(fixture.ref).catch(() => null);
      if (details) {
        events = details.events.map((e) => ({
          id: e.id,
          fixtureId: fixture.id,
          type: e.type,
          minute: e.minute,
          teamId: e.teamId ?? null,
          player: e.playerName ?? null,
          detail: e.detail ?? null,
          externalId: null,
          createdAt: new Date(),
        }));
        statistics = Object.entries(details.statistics?.home ?? {}).map(([statType, value], i) => ({
          id: `tmp-${i}`,
          fixtureId: fixture.id,
          teamId: fixture.homeTeamId,
          period: 'full',
          statType,
          value: String(value),
        }));
      }
    }

    // Filter embedded stream sources by the caller's access tier.
    const embedded = fixture.streams ?? [];
    let permittedStreams = embedded;
    if (embedded.some((s) => s.access !== 'FREE')) {
      const access = await this.payments.accessSnapshot(
        req.user?.userId,
        req.user?.role,
        fixture.id,
      );
      permittedStreams = embedded.filter((s) => {
        if (access.staff) return true;
        if (s.access === 'FREE') return true;
        if (s.access === 'PREMIUM') return access.premium;
        return access.ppv;
      });
    }

    return { ...fixture, streams: permittedStreams, events, statistics };
  }

  @Get(':id/streams')
  async streams(@Param('id') id: string) {
    try {
      const fixture = await this.prisma.fixture.findFirst({
        where: { OR: [{ id }, { ref: id }] },
        select: { id: true },
      });
      if (!fixture) throw new NotFoundException('Match not found');
      return await this.prisma.streamingSource.findMany({
        where: { fixtureId: fixture.id, status: 'ACTIVE' },
        orderBy: { priority: 'asc' },
      });
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      return [];
    }
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MODERATOR')
  syncFixtures(@Query('date') date?: string) {
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('date must be YYYY-MM-DD');
    }
    return this.sync.syncFixtures(date);
  }
}
