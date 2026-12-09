import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  Competition,
  Fixture,
  FixtureFilters,
  FootballDataProvider,
  MatchDetails,
  StandingRow,
  Team,
} from '../types';

/**
 * football-data.org provider (v4).
 * Docs: https://www.football-data.org/documentation/v4
 * Requires FOOTBALL_DATA_API_KEY. Free tier covers a fixed set of competitions.
 */
@Injectable()
export class FootballDataOrgProvider implements FootballDataProvider {
  readonly name = 'footballDataOrg';
  private readonly baseUrl = 'https://api.football-data.org/v4';

  constructor(private config: ConfigService) {}

  get enabled() {
    return !!this.config.get<string>('FOOTBALL_DATA_API_KEY');
  }

  private headers() {
    return { 'X-Auth-Token': this.config.get<string>('FOOTBALL_DATA_API_KEY') ?? '' };
  }

  async isAvailable(): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      const res = await fetch(`${this.baseUrl}/competitions`, {
        headers: this.headers(),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async get<T>(path: string): Promise<T | null> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  }

  private mapStatus(s: string): Fixture['status'] {
    if (s === 'IN_PLAY' || s === 'PAUSED') return 'live';
    if (s === 'HALF_TIME') return 'halftime';
    if (s === 'FINISHED') return 'finished';
    if (s === 'POSTPONED' || s === 'SUSPENDED') return 'postponed';
    if (s === 'CANCELLED') return 'cancelled';
    return 'scheduled';
  }

  private mapFixture(m: any): Fixture {
    return {
      id: `fdo-${m.id}`,
      competition: {
        id: `fdo-c-${m.competition?.id ?? 'unknown'}`,
        name: m.competition?.name ?? 'Unknown',
        externalIds: { footballDataOrg: String(m.competition?.id ?? '') },
      },
      homeTeam: {
        id: `fdo-t-${m.homeTeam?.id}`,
        name: m.homeTeam?.name ?? 'Home',
        logoUrl: m.homeTeam?.crest,
        externalIds: { footballDataOrg: String(m.homeTeam?.id ?? '') },
      },
      awayTeam: {
        id: `fdo-t-${m.awayTeam?.id}`,
        name: m.awayTeam?.name ?? 'Away',
        logoUrl: m.awayTeam?.crest,
        externalIds: { footballDataOrg: String(m.awayTeam?.id ?? '') },
      },
      kickoffAt: m.utcDate,
      status: this.mapStatus(m.status ?? 'SCHEDULED'),
      homeScore: m.score?.fullTime?.home ?? m.score?.halfTime?.home,
      awayScore: m.score?.fullTime?.away ?? m.score?.halfTime?.away,
      minute: m.minute,
      venue: m.venue,
      externalIds: { footballDataOrg: String(m.id) },
    };
  }

  async getFixtures(filters: FixtureFilters): Promise<Fixture[]> {
    if (filters.date && filters.date !== new Date().toISOString().slice(0, 10)) {
      // v4 date endpoint: /matches?dateFrom=&dateTo=
      const data = await this.get<any>(`/matches?dateFrom=${filters.date}&dateTo=${filters.date}`);
      return (data?.matches ?? []).map((m: any) => this.mapFixture(m));
    }
    const data = await this.get<any>('/matches');
    return (data?.matches ?? []).map((m: any) => this.mapFixture(m));
  }

  async getLiveMatches(): Promise<Fixture[]> {
    const data = await this.get<any>('/matches');
    return (data?.matches ?? [])
      .filter((m: any) => ['IN_PLAY', 'PAUSED', 'HALF_TIME'].includes(m.status))
      .map((m: any) => this.mapFixture(m));
  }

  async getMatchDetails(matchId: string): Promise<MatchDetails | null> {
    const extId = matchId.replace(/^fdo-/, '');
    const m = await this.get<any>(`/matches/${extId}`);
    if (!m) return null;
    const fixture = this.mapFixture(m);
    return {
      ...fixture,
      events: (m.matchStatistics ?? [])
        .flatMap((t: any) => t.statistics ?? [])
        .map((s: any, i: number) => ({
          id: `${matchId}-st-${i}`,
          type: 'other' as const,
          minute: 0,
          detail: `${s.type}: ${s.scoring ?? ''}`,
        })),
    };
  }

  async getStandings(competitionId: string): Promise<StandingRow[]> {
    const extId = competitionId.replace(/^fdo-c-/, '');
    const data = await this.get<any>(`/competitions/${extId}/standings`);
    const table = data?.standings?.[0]?.table ?? [];
    return table.map((r: any, i: number) => ({
      position: r.position ?? i + 1,
      team: {
        id: `fdo-t-${r.team?.id}`,
        name: r.team?.name ?? 'Unknown',
        logoUrl: r.team?.crest,
        externalIds: { footballDataOrg: String(r.team?.id ?? '') },
      },
      played: r.playedGames ?? 0,
      won: r.won ?? 0,
      drawn: r.draw ?? 0,
      lost: r.lost ?? 0,
      goalsFor: r.goalsFor ?? 0,
      goalsAgainst: r.goalsAgainst ?? 0,
      goalDifference: r.goalDifference ?? 0,
      points: r.points ?? 0,
    }));
  }

  async getTeams(competitionId: string): Promise<Team[]> {
    const extId = competitionId.replace(/^fdo-c-/, '');
    const data = await this.get<any>(`/competitions/${extId}/teams`);
    return (data?.teams ?? []).map((t: any) => ({
      id: `fdo-t-${t.team?.id}`,
      name: t.team?.name ?? 'Unknown',
      logoUrl: t.team?.crest,
      shortName: t.team?.shortName,
      externalIds: { footballDataOrg: String(t.team?.id ?? '') },
    }));
  }

  async search(query: string) {
    const data = await this.get<any>(`/competitions?name=${encodeURIComponent(query)}`);
    const competitions = (data?.competitions ?? []).slice(0, 10).map((c: any) => ({
      id: `fdo-c-${c.id}`,
      name: c.name,
      country: c.area?.name,
      logoUrl: c.emblem,
      externalIds: { footballDataOrg: String(c.id) },
    }));
    return { teams: [] as Team[], competitions };
  }
}
