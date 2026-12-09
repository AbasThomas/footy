import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  Competition,
  Fixture,
  FixtureFilters,
  FootballDataProvider,
  MatchDetails,
  MatchStatus,
  StandingRow,
  Team,
} from '../types';

/**
 * API-Football (api-sports.io) provider.
 * Docs: https://www.api-football.com/documentation-v3
 * Requires API_FOOTBALL_KEY in env.
 */
@Injectable()
export class ApiFootballProvider implements FootballDataProvider {
  readonly name = 'apiFootball';
  private readonly logger = new Logger(ApiFootballProvider.name);
  private readonly baseUrl = 'https://v3.football.api-sports.io';

  constructor(private config: ConfigService) {}

  get enabled() {
    return !!this.config.get<string>('API_FOOTBALL_KEY');
  }

  private headers() {
    return { 'x-apisports-key': this.config.get<string>('API_FOOTBALL_KEY') ?? '' };
  }

  async isAvailable(): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      const res = await fetch(`${this.baseUrl}/status`, {
        headers: this.headers(),
        signal: AbortSignal.timeout(5000),
      });
      const json = (await res.json()) as { response?: { account?: { status?: string } } };
      return json.response?.account?.status === 'active';
    } catch {
      return false;
    }
  }

  private async get<T>(path: string, params: Record<string, string> = {}): Promise<T[]> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      this.logger.warn(`API-Football ${path} failed: HTTP ${res.status}`);
      return [];
    }
    const json = (await res.json()) as { response?: T[] };
    return json.response ?? [];
  }

  private mapStatus(fixture: { status: { short: string } }): MatchStatus {
    const s = fixture.status.short;
    if (s === '1H' || s === '2H' || s === 'ET' || s === 'BT' || s === 'P' || s === 'LIVE') return 'live';
    if (s === 'HT') return 'halftime';
    if (s === 'FT' || s === 'AET' || s === 'PEN') return 'finished';
    if (s === 'PST' || s === 'SUSP' || s === 'ABD' || s === 'AWD' || s === 'WO') return 'postponed';
    if (s === 'CANC' || s === 'ABD') return 'cancelled';
    return 'scheduled';
  }

  private mapFixture(f: any): Fixture {
    return {
      id: `apif-${f.fixture.id}`,
      competition: {
        id: `apif-lg-${f.league.id}`,
        name: f.league.name,
        country: f.league.country,
        logoUrl: f.league.logo,
        externalIds: { apiFootball: String(f.league.id) },
      },
      homeTeam: {
        id: `apif-t-${f.teams.home.id}`,
        name: f.teams.home.name,
        logoUrl: f.teams.home.logo,
        externalIds: { apiFootball: String(f.teams.home.id) },
      },
      awayTeam: {
        id: `apif-t-${f.teams.away.id}`,
        name: f.teams.away.name,
        logoUrl: f.teams.away.logo,
        externalIds: { apiFootball: String(f.teams.away.id) },
      },
      kickoffAt: f.fixture.date,
      status: this.mapStatus(f),
      homeScore: f.goals.home ?? undefined,
      awayScore: f.goals.away ?? undefined,
      minute: f.fixture.status.elapsed ?? undefined,
      venue: f.fixture.venue,
      externalIds: { apiFootball: String(f.fixture.id) },
    };
  }

  async getFixtures(filters: FixtureFilters): Promise<Fixture[]> {
    const params: Record<string, string> = {};
    if (filters.date) params.date = filters.date;
    if (filters.live) params.live = 'all';
    const extLeague = filters.competitionId
      ? this.externalId(filters.competitionId, 'apiFootball')
      : undefined;
    const extTeam = filters.teamId ? this.externalId(filters.teamId, 'apiFootball') : undefined;
    if (extLeague) params.league = extLeague;
    if (extTeam) params.team = extTeam;

    const raw = await this.get<any>('/fixtures', params);
    return raw.map((f) => this.mapFixture(f)).filter((f) => {
      if (filters.status && f.status !== filters.status) return false;
      return true;
    });
  }

  async getLiveMatches(): Promise<Fixture[]> {
    const raw = await this.get<any>('/fixtures', { live: 'all' });
    return raw.map((f) => this.mapFixture(f));
  }

  async getMatchDetails(matchId: string): Promise<MatchDetails | null> {
    const extId = this.externalId(matchId, 'apiFootball');
    if (!extId) return null;
    const [raw] = await this.get<any>('/fixtures', { id: extId });
    if (!raw) return null;
    const fixture = this.mapFixture(raw);

    const [events, stats, lineups] = await Promise.all([
      this.get<any>('/fixtures/events', { fixture: extId }),
      this.get<any>('/fixtures/statistics', { fixture: extId }),
      this.get<any>('/fixtures/lineups', { fixture: extId }),
    ]);

    const eventsMapped = (events as any[]).map((e, i) => ({
      id: `${matchId}-ev-${i}`,
      type: this.mapEventType(e.type, e.detail),
      minute: e.time?.elapsed ?? 0,
      teamId: e.team?.id ? `apif-t-${e.team.id}` : undefined,
      playerName: e.player?.name,
      detail: e.detail,
    }));

    return { ...fixture, events: eventsMapped, statistics: this.mapStats(stats), lineups };
  }

  private mapEventType(type?: string, detail?: string) {
    const t = `${type ?? ''} ${detail ?? ''}`.toLowerCase();
    if (t.includes('goal')) return 'goal' as const;
    if (t.includes('card')) return 'card' as const;
    if (t.includes('subst')) return 'substitution' as const;
    if (t.includes('var')) return 'var' as const;
    return 'other' as const;
  }

  private mapStats(raw: any[]) {
    if (!Array.isArray(raw) || raw.length < 2) return undefined;
    const pick = (teamStats: any[]) =>
      Object.fromEntries(teamStats.map((s) => [s.type, s.value]));
    return { home: pick(raw[0]?.statistics ?? []), away: pick(raw[1]?.statistics ?? []) };
  }

  async getStandings(competitionId: string): Promise<StandingRow[]> {
    const league = this.externalId(competitionId, 'apiFootball');
    if (!league) return [];
    const raw = await this.get<any>('/standings', { league });
    const table = raw[0]?.league?.standings?.[0] ?? [];
    return (table as any[]).map((r, i) => ({
      position: r.rank ?? i + 1,
      team: {
        id: `apif-t-${r.team.id}`,
        name: r.team.name,
        logoUrl: r.team.logo,
        externalIds: { apiFootball: String(r.team.id) },
      },
      played: r.all.played,
      won: r.all.win,
      drawn: r.all.draw,
      lost: r.all.lose,
      goalsFor: r.all.goals.for,
      goalsAgainst: r.all.goals.against,
      goalDifference: r.goalsDiff,
      points: r.points,
    }));
  }

  async getTeams(competitionId: string): Promise<Team[]> {
    const league = this.externalId(competitionId, 'apiFootball');
    if (!league) return [];
    const raw = await this.get<any>('/teams', { league });
    return raw.map((t) => ({
      id: `apif-t-${t.team.id}`,
      name: t.team.name,
      logoUrl: t.team.logo,
      externalIds: { apiFootball: String(t.team.id) },
    }));
  }

  async search(query: string) {
    // API-Football has no global search endpoint; search teams by name.
    const raw = await this.get<any>('/teams', {});
    const q = query.toLowerCase();
    const teams = raw
      .filter((t) => t.team.name.toLowerCase().includes(q))
      .slice(0, 10)
      .map((t) => ({
        id: `apif-t-${t.team.id}`,
        name: t.team.name,
        logoUrl: t.team.logo,
        externalIds: { apiFootball: String(t.team.id) },
      }));
    return { teams, competitions: [] as Competition[] };
  }

  /** Extract the provider-specific external id embedded in our canonical id. */
  private externalId(canonicalId: string, prefix: string): string | undefined {
    // Canonical ids look like "apif-lg-39" / "apif-t-50"; prefix maps to apiFootball.
    const match = canonicalId.match(/apif-(?:lg|t)-(.+)/);
    return match ? match[1] : undefined;
  }
}
