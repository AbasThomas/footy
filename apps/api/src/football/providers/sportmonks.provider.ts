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
 * Sportmonks Football API provider.
 * Docs: https://docs.sportmonks.com/
 * Requires SPORTMONKS_API_KEY. Implementation is activated once licensed
 * access and endpoint mapping are configured; returns empty until then.
 */
@Injectable()
export class SportmonksProvider implements FootballDataProvider {
  readonly name = 'sportmonks';

  constructor(private config: ConfigService) {}

  get enabled() {
    return !!this.config.get<string>('SPORTMONKS_API_KEY');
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
  async search(_q: string) {
    return { teams: [] as Team[], competitions: [] as Competition[] };
  }
}
