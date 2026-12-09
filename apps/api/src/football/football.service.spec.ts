import { describe, expect, it } from 'vitest';
import { FootballService } from './football.service';
import type { Fixture, FixtureFilters, FootballDataProvider } from './types';

function fixture(partial: Partial<Fixture>): Fixture {
  return {
    id: 'x-1',
    competition: { id: 'c1', name: 'Premier League' },
    homeTeam: { id: 'h1', name: 'Arsenal' },
    awayTeam: { id: 'a1', name: 'Chelsea' },
    kickoffAt: '2026-12-10T15:00:00Z',
    status: 'scheduled',
    ...partial,
  };
}

function stubProvider(name: string, fixtures: Fixture[]): FootballDataProvider {
  return {
    name,
    enabled: true,
    isAvailable: async () => true,
    getFixtures: async (_f: FixtureFilters) => fixtures,
    getLiveMatches: async () => fixtures.filter((f) => f.status === 'live'),
    getMatchDetails: async () => null,
    getStandings: async () => [],
    getTeams: async () => [],
    search: async () => ({ teams: [], competitions: [] }),
  };
}

function serviceWith(...providers: FootballDataProvider[]) {
  // Constructor takes 4 concrete providers; cast stubs through.
  return new FootballService(
    providers[0] as never,
    providers[1] as never,
    providers[2] as never,
    providers[3] as never,
  );
}

describe('FootballService aggregation', () => {
  it('deduplicates the same match reported by two providers', async () => {
    const p1 = stubProvider('apiFootball', [
      fixture({ id: 'apif-1', homeScore: 1, awayScore: 0, status: 'live' }),
    ]);
    const p2 = stubProvider('footballDataOrg', [
      fixture({ id: 'fdo-9', homeScore: undefined, awayScore: undefined }),
    ]);
    const svc = serviceWith(p1, p2, stubProvider('sportmonks', []), stubProvider('theSportsDb', []));

    const result = await svc.getFixtures({});
    expect(result).toHaveLength(1);
    // Prefers the entry carrying score data.
    expect(result[0].id).toBe('apif-1');
  });

  it('keeps genuinely different matches separate', async () => {
    const p1 = stubProvider('apiFootball', [
      fixture({ id: 'apif-1', homeTeam: { id: 'h1', name: 'Arsenal' } }),
      fixture({ id: 'apif-2', homeTeam: { id: 'h2', name: 'Liverpool' } }),
    ]);
    const svc = serviceWith(p1, stubProvider('footballDataOrg', []), stubProvider('sportmonks', []), stubProvider('theSportsDb', []));
    const result = await svc.getFixtures({});
    expect(result).toHaveLength(2);
  });
});
