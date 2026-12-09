import { Module } from '@nestjs/common';
import { MatchesController } from './matches.controller';
import { MatchSyncService } from './match-sync.service';
import { FootballModule } from '../football/football.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [FootballModule, PaymentsModule],
  controllers: [MatchesController],
  providers: [MatchSyncService],
})
export class MatchesModule {}
