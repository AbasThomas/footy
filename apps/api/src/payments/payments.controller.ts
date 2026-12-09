import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaystackService } from './paystack.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.guard';
import { IsIn, IsOptional, IsString } from 'class-validator';
import type { Request } from 'express';

type AuthedRequest = Request & { user: { userId: string; role?: string } };

class InitializeDto {
  @IsIn(['PREMIUM', 'PPV']) plan!: 'PREMIUM' | 'PPV';
  @IsOptional() @IsString() fixtureRef?: string;
}

@Controller()
export class PaymentsController {
  constructor(
    private payments: PaymentsService,
    private paystack: PaystackService,
  ) {}

  /** Public config check so the UI knows whether to show checkout. */
  @Get('payments/config')
  config() {
    return { paystack: this.paystack.configured };
  }

  @Post('payments/initialize')
  @UseGuards(JwtAuthGuard)
  initialize(@Req() req: AuthedRequest, @Body() dto: InitializeDto) {
    return this.payments.initialize(req.user.userId, dto.plan, dto.fixtureRef);
  }

  /** Client-side verification after Paystack redirect. */
  @Get('payments/verify/:reference')
  @UseGuards(JwtAuthGuard)
  verify(@Req() req: AuthedRequest, @Param('reference') reference: string) {
    return this.payments.confirm(reference, req.user.userId);
  }

  /** Paystack webhook — signature-verified, no auth guard. */
  @Post('payments/webhook')
  webhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-paystack-signature') signature?: string,
  ) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    return this.payments.handleWebhook(raw, signature);
  }

  @Get('payments/transactions')
  @UseGuards(JwtAuthGuard)
  transactions(@Req() req: AuthedRequest) {
    return this.payments.transactions(req.user.userId);
  }

  @Get('subscriptions/me')
  @UseGuards(JwtAuthGuard)
  subscription(@Req() req: AuthedRequest) {
    return this.payments.subscription(req.user.userId);
  }

  /** Admin: list all subscriptions with user info. */
  @Get('admin/subscriptions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminSubscriptions(@Query('page') page?: string) {
    void page;
    return this.payments.listAllSubscriptions();
  }
}
