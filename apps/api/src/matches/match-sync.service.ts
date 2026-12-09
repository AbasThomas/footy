import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FootballService } from '../football/football.service';
import type { Fixture } from '../football/types';

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Syncs normalized provider fixtures into the relational store so they can
 * carry streaming sources, chat rooms, favourites and watch history.
 * Provider fixtures are keyed by their canonical `ref` (e.g. "apif-12345").
 */
@Injectable()
export class MatchSyncService {
  private readonly logger = new Logger(MatchSyncService.name);

  constructor(
    private prisma: PrismaService,
    private football: FootballService,
  ) {}

  private async upsertTeam(f: Fixture, side: 'homeTeam' | 'awayTeam') {
    const t = f[side];
    const slug = slugify(`${t.name}-${t.id}`);
    return this.prisma.team.upsert({
      where: { slug },
      update: {
        name: t.name,
        shortName: t.shortName,
        logoUrl: t.logoUrl,
        country: t.country,
        externalIds: t.externalIds ?? {},
      },
      create: {
        name: t.name,
        slug,
        shortName: t.shortName,
        logoUrl: t.logoUrl,
        country: t.country,
        externalIds: t.externalIds ?? {},
      },
    });
  }

  async syncFixtures(date?: string): Promise<{ synced: number }> {
    const fixtures = await this.football.getFixtures({ date });
    let synced = 0;

    for (const f of fixtures) {
      try {
        const compSlug = slugify(`${f.competition.name}-${f.competition.id}`);
        const competition = await this.prisma.competition.upsert({
          where: { slug: compSlug },
          update: {
            name: f.competition.name,
            logoUrl: f.competition.logoUrl,
            externalIds: f.competition.externalIds ?? {},
          },
          create: {
            name: f.competition.name,
            slug: compSlug,
            logoUrl: f.competition.logoUrl,
            externalIds: f.competition.externalIds ?? {},
          },
        });

        const [homeTeam, awayTeam] = await Promise.all([
          this.upsertTeam(f, 'homeTeam'),
          this.upsertTeam(f, 'awayTeam'),
        ]);

        const status = f.status.toUpperCase() as
          | 'SCHEDULED'
          | 'LIVE'
          | 'HALFTIME'
          | 'FINISHED'
          | 'POSTPONED'
          | 'CANCELLED';

        await this.prisma.fixture.upsert({
          where: { ref: f.id },
          update: {
            competitionId: competition.id,
            homeTeamId: homeTeam.id,
            awayTeamId: awayTeam.id,
            kickoffAt: new Date(f.kickoffAt),
            status,
            homeScore: f.homeScore ?? null,
            awayScore: f.awayScore ?? null,
            minute: f.minute ?? null,
            venue: f.venue ?? null,
            externalIds: f.externalIds ?? {},
          },
          create: {
            ref: f.id,
            competitionId: competition.id,
            homeTeamId: homeTeam.id,
            awayTeamId: awayTeam.id,
            kickoffAt: new Date(f.kickoffAt),
            status,
            homeScore: f.homeScore ?? null,
            awayScore: f.awayScore ?? null,
            minute: f.minute ?? null,
            venue: f.venue ?? null,
            externalIds: f.externalIds ?? {},
          },
        });
        synced++;
      } catch (err) {
        this.logger.warn(`Failed to sync fixture ${f.id}: ${String(err)}`);
      }
    }

    return { synced };
  }
}
