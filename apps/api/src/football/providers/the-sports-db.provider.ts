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
 * TheSportsDB provider — primarily team badges, competition metadata,
 * players and imagery. Requires THESPORTSDB_API_KEY (or works keyless at
 * lower rate limits for v1 endpoints).
 */
@Injectable()
export class TheSportsDbProvider implements FootballDataProvider {
  readonly name = 'theSportsDb';

  constructor(private config: ConfigService) {}

  get enabled() {
    // TheSportsDB v1 has a free test tier; treat as enabled unless explicitly off.
    return this.config.get<string>('THESPORTSDB_ENABLED', 'true') !== 'false';
  }

  async isAvailable() {
    return this.enabled;
  }

  async getFixtures(_filters: FixtureFilters): Promise<Fixture[]> {
    return [];
  }
  async getLiveMatches(): Promise<Fixture[]> {
    return [];
  }
  async getMatchDetails(_id: string): Promise<MatchDetails | null> {
    return null;
  }
  async getStandings(_id: string): Promise<StandingRow[]> {
    return [];
  }
  async getTeams(_id: string): Promise<Team[]> {
    return [];
  }
  async search(query: string) {
    const key = this.config.get<string>('THESPORTSDB_API_KEY') ?? '3';
    try {
      const res = await fetch(
        `https://www.thesportsdb.com/api/v1/json/${key}/searchteams.php?t=${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(10_000) },
      );
      const json = (await res.json()) as { teams?: any[] };
      const teams = (json.teams ?? []).slice(0, 10).map((t) => ({
        id: `tsdb-t-${t.idTeam}`,
        name: t.strTeam,
        logoUrl: t.strBadge,
        country: t.strCountry,
        externalIds: { theSportsDb: String(t.idTeam) },
      }));
      return { teams, competitions: [] as Competition[] };
    } catch {
      return { teams: [] as Team[], competitions: [] as Competition[] };
    }
  }
}
