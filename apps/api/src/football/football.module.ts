import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';
import { ApiFootballProvider } from './providers/api-football.provider';
import { FootballDataOrgProvider } from './providers/football-data-org.provider';
import { SportmonksProvider } from './providers/sportmonks.provider';
import { TheSportsDbProvider } from './providers/the-sports-db.provider';

@Module({
  controllers: [FootballController],
  providers: [
    FootballService,
    ApiFootballProvider,
    FootballDataOrgProvider,
    SportmonksProvider,
    TheSportsDbProvider,
  ],
  exports: [FootballService],
})
export class FootballModule {}
