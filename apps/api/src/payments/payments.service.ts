import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PaystackService } from './paystack.service';

const PREMIUM_PERIOD_DAYS = 30;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private paystack: PaystackService,
    private config: ConfigService,
  ) {}

  private premiumPriceKobo() {
    return Number(this.config.get<string>('PAYSTACK_PREMIUM_PRICE_KOBO') ?? '500000');
  }

  async initialize(
    userId: string,
    plan: 'PREMIUM' | 'PPV',
    fixtureRef?: string,
  ) {
    if (!this.paystack.configured) {
      throw new BadRequestException('Payments are not configured on this deployment');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    let fixtureId: string | undefined;
    let amount = this.premiumPriceKobo();

    if (plan === 'PPV') {
      if (!fixtureRef) throw new BadRequestException('fixtureRef is required for PPV');
      const fixture = await this.prisma.fixture.findFirst({
        where: { OR: [{ id: fixtureRef }, { ref: fixtureRef }] },
        select: { id: true },
      });
      if (!fixture) {
        throw new BadRequestException('Match not found — it must be synced before PPV purchase');
      }
      fixtureId = fixture.id;
      amount = Number(this.config.get<string>('PAYSTACK_PPV_PRICE_KOBO') ?? '100000');
    }

    const reference = `sf-${plan.toLowerCase()}-${randomBytes(8).toString('hex')}`;
    const callbackUrl =
      this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';

    await this.prisma.payment.create({
      data: {
        userId,
        provider: 'paystack',
        providerRef: reference,
        amount,
        currency: this.config.get<string>('PAYSTACK_CURRENCY') ?? 'NGN',
        status: 'pending',
        plan,
        fixtureId,
        metadata: { fixtureRef },
      },
    });

    const result = await this.paystack.initializeTransaction({
      email: user.email,
      amountKobo: amount,
      reference,
      callbackUrl: `${callbackUrl}/payment/callback`,
      metadata: { userId, plan, fixtureRef, fixtureId },
    });

    return { authorizationUrl: result.authorizationUrl, reference: result.reference };
  }

  /** Confirm a payment by reference — used by callback page and webhook. */
  async confirm(reference: string, userId?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerRef: reference },
      include: { user: { select: { id: true } } },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (userId && payment.userId !== userId) throw new BadRequestException('Not your payment');
    if (payment.status === 'success') return { status: 'success', plan: payment.plan };

    const txn = await this.paystack.verifyTransaction(reference);
    if (txn.status !== 'success') {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'failed' },
      });
      return { status: 'failed' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'success' },
      });

      if (payment.plan === 'PREMIUM') {
        const now = new Date();
        const existing = await tx.subscription.findUnique({
          where: { userId: payment.userId },
        });
        const base =
          existing &&
          existing.status === 'ACTIVE' &&
          existing.currentPeriodEnd > now
            ? existing.currentPeriodEnd
            : now;
        const end = new Date(base);
        end.setDate(end.getDate() + PREMIUM_PERIOD_DAYS);

        await tx.subscription.upsert({
          where: { userId: payment.userId },
          update: {
            plan: 'PREMIUM',
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: end,
          },
          create: {
            userId: payment.userId,
            plan: 'PREMIUM',
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: end,
          },
        });

        await tx.user.update({
          where: { id: payment.userId },
          data: { role: 'PREMIUM' },
        });
      }
    });

    return { status: 'success', plan: payment.plan };
  }

  async handleWebhook(rawBody: Buffer | string, signature: string | undefined) {
    if (!this.paystack.verifyWebhookSignature(rawBody, signature)) {
      this.logger.warn('Paystack webhook signature verification failed');
      return { received: true, verified: false };
    }

    const event = JSON.parse(rawBody.toString()) as {
      event?: string;
      data?: { reference?: string };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      try {
        await this.confirm(event.data.reference);
      } catch (err) {
        this.logger.error(`Webhook confirm failed: ${String(err)}`);
      }
    }
    return { received: true, verified: true };
  }

  transactions(userId: string) {
    return this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  subscription(userId: string) {
    return this.prisma.subscription.findUnique({ where: { userId } });
  }

  listAllSubscriptions() {
    return this.prisma.subscription.findMany({
      include: {
        user: { select: { id: true, email: true, username: true, role: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
  }

  /** Batch access snapshot for filtering a fixture's stream sources. */
  async accessSnapshot(
    userId: string | undefined,
    role: string | undefined,
    fixtureId: string,
  ): Promise<{ premium: boolean; ppv: boolean; staff: boolean }> {
    const staff = role === 'ADMIN' || role === 'MODERATOR';
    if (!userId) return { premium: false, ppv: false, staff };

    const [sub, ppvPayment] = await Promise.all([
      this.prisma.subscription.findUnique({ where: { userId } }),
      this.prisma.payment.findFirst({
        where: { userId, fixtureId, status: 'success', plan: 'PPV' },
        select: { id: true },
      }),
    ]);

    return {
      staff,
      premium: !!(
        sub &&
        sub.plan === 'PREMIUM' &&
        sub.status === 'ACTIVE' &&
        sub.currentPeriodEnd > new Date()
      ),
      ppv: !!ppvPayment,
    };
  }

  /** Whether the user can access a stream of the given tier for a fixture. */
  async canAccess(
    userId: string | undefined,
    role: string | undefined,
    fixtureId: string,
    access: 'FREE' | 'PREMIUM' | 'PPV',
  ): Promise<boolean> {
    if (access === 'FREE') return true;
    if (!userId) return false;
    if (role === 'ADMIN' || role === 'MODERATOR') return true;

    if (access === 'PREMIUM') {
      const sub = await this.prisma.subscription.findUnique({ where: { userId } });
      return !!(
        sub &&
        sub.plan === 'PREMIUM' &&
        sub.status === 'ACTIVE' &&
        sub.currentPeriodEnd > new Date()
      );
    }

    // PPV: any successful payment for this fixture by this user.
    const payment = await this.prisma.payment.findFirst({
      where: { userId, fixtureId, status: 'success', plan: 'PPV' },
    });
    return !!payment;
  }
}
