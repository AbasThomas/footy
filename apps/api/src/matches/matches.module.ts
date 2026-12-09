import { Module } from '@nestjs/common';
import { MatchesController } from './matches.controller';
import { MatchSyncService } from './match-sync.service';
import { FootballModule } from '../football/football.module';

@Module({
  imports: [FootballModule],
  controllers: [MatchesController],
  providers: [MatchSyncService],
})
export class MatchesModule {}
