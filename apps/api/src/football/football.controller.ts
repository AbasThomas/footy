import { Controller, Get, Param, Query } from '@nestjs/common';
import { FootballService } from './football.service';
import type { FixtureFilters, MatchStatus } from './types';

@Controller('football')
export class FootballController {
  constructor(private readonly football: FootballService) {}

  @Get('providers')
  providers() {
    return this.football.listProviders();
  }

  @Get('fixtures')
  fixtures(
    @Query('date') date?: string,
    @Query('competitionId') competitionId?: string,
    @Query('teamId') teamId?: string,
    @Query('status') status?: MatchStatus,
    @Query('live') live?: string,
  ) {
    const filters: FixtureFilters = {
      date,
      competitionId,
      teamId,
      status,
      live: live === 'true',
    };
    return this.football.getFixtures(filters);
  }

  @Get('live')
  live() {
    return this.football.getLiveMatches();
  }

  @Get('matches/:id')
  match(@Param('id') id: string) {
    return this.football.getMatchDetails(id);
  }

  @Get('competitions/:id/standings')
  standings(@Param('id') id: string) {
    return this.football.getStandings(id);
  }

  @Get('competitions/:id/teams')
  teams(@Param('id') id: string) {
    return this.football.getTeams(id);
  }

  @Get('search')
  search(@Query('q') q: string) {
    return this.football.search(q ?? '');
  }
}
