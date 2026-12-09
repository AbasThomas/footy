import { Injectable, Logger } from '@nestjs/common';
import { ApiFootballProvider } from './providers/api-football.provider';
import { FootballDataOrgProvider } from './providers/football-data-org.provider';
import { SportmonksProvider } from './providers/sportmonks.provider';
import { TheSportsDbProvider } from './providers/the-sports-db.provider';
import type {
  Competition,
  Fixture,
  FixtureFilters,
  FootballDataProvider,
  MatchDetails,
  StandingRow,
  Team,
} from './types';

/**
 * Aggregates data across football providers: queries each enabled provider,
 * normalizes to canonical types, deduplicates fixtures, and tracks provider
 * health for failover decisions.
 */
@Injectable()
export class FootballService {
  private readonly logger = new Logger(FootballService.name);
  private providers: FootballDataProvider[];
  private availability = new Map<string, { ok: boolean; checkedAt: number }>();

  constructor(
    apiFootball: ApiFootballProvider,
    footballDataOrg: FootballDataOrgProvider,
    sportmonks: SportmonksProvider,
    theSportsDb: TheSportsDbProvider,
  ) {
    this.providers = [apiFootball, footballDataOrg, sportmonks, theSportsDb];
  }

  listProviders() {
    return this.providers.map((p) => ({
      name: p.name,
      enabled: p.enabled,
      available: this.availability.get(p.name)?.ok ?? null,
      lastCheckedAt: this.availability.get(p.name)?.checkedAt ?? null,
    }));
  }

  private async healthyProviders(): Promise<FootballDataProvider[]> {
    const results = await Promise.all(
      this.providers.map(async (p) => {
        if (!p.enabled) return { p, ok: false };
        const ok = await p.isAvailable().catch(() => false);
        this.availability.set(p.name, { ok, checkedAt: Date.now() });
        return { p, ok };
      }),
    );
    const healthy = results.filter((r) => r.ok).map((r) => r.p);
    if (healthy.length === 0) {
      this.logger.warn('No football data providers available');
    }
    return healthy;
  }

  /** Dedup key: same teams + same kickoff (within the hour) = same match. */
  private dedupKey(f: Fixture): string {
    const day = f.kickoffAt.slice(0, 13); // YYYY-MM-DDTHH
    return `${f.homeTeam.name.toLowerCase()}|${f.awayTeam.name.toLowerCase()}|${day}`;
  }

  private mergeFixtures(lists: Fixture[][]): Fixture[] {
    const seen = new Map<string, Fixture>();
    for (const list of lists) {
      for (const f of list) {
        const key = this.dedupKey(f);
        const existing = seen.get(key);
        // Prefer the fixture with a score/status (live data) over scheduled.
        if (!existing || (f.homeScore !== undefined && existing.homeScore === undefined)) {
          seen.set(key, f);
        }
      }
    }
    return [...seen.values()].sort(
      (a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime(),
    );
  }

  async getFixtures(filters: FixtureFilters = {}): Promise<Fixture[]> {
    const providers = await this.healthyProviders();
    const results = await Promise.all(
      providers.map((p) => p.getFixtures(filters).catch(() => [] as Fixture[])),
    );
    return this.mergeFixtures(results);
  }

  async getLiveMatches(): Promise<Fixture[]> {
    const providers = await this.healthyProviders();
    const results = await Promise.all(
      providers.map((p) => p.getLiveMatches().catch(() => [] as Fixture[])),
    );
    return this.mergeFixtures(results).filter((f) => f.status === 'live' || f.status === 'halftime');
  }

  async getMatchDetails(fixtureId: string): Promise<MatchDetails | null> {
    const provider =
      this.providers.find((p) => fixtureId.startsWith(p.name === 'apiFootball' ? 'apif' : p.name === 'footballDataOrg' ? 'fdo' : p.name === 'sportmonks' ? 'sm' : 'tsdb')) ??
      this.providers[0];
    if (!provider?.enabled) return null;
    return provider.getMatchDetails(fixtureId).catch(() => null);
  }

  async getStandings(competitionId: string): Promise<StandingRow[]> {
    const providers = await this.healthyProviders();
    for (const p of providers) {
      const rows = await p.getStandings(competitionId).catch(() => []);
      if (rows.length) return rows;
    }
    return [];
  }

  async getTeams(competitionId: string): Promise<Team[]> {
    const providers = await this.healthyProviders();
    for (const p of providers) {
      const teams = await p.getTeams(competitionId).catch(() => []);
      if (teams.length) return teams;
    }
    return [];
  }

  async search(query: string): Promise<{ teams: Team[]; competitions: Competition[] }> {
    const providers = await this.healthyProviders();
    const results = await Promise.all(
      providers.map((p) => p.search(query).catch(() => ({ teams: [], competitions: [] }))),
    );
    const seenTeams = new Set<string>();
    const teams: Team[] = [];
    const competitions: Competition[] = [];
    for (const r of results) {
      for (const t of r.teams) {
        const key = t.name.toLowerCase();
        if (!seenTeams.has(key)) {
          seenTeams.add(key);
          teams.push(t);
        }
      }
      competitions.push(...r.competitions);
    }
    return { teams: teams.slice(0, 20), competitions: competitions.slice(0, 20) };
  }
}
