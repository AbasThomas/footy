import { Module } from '@nestjs/common';
import { StreamingController } from './streaming.controller';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [PaymentsModule],
  controllers: [StreamingController],
})
export class StreamingModule {}
