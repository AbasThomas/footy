import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface PaystackInitResult {
  authorizationUrl: string;
  reference: string;
  accessCode: string;
}

@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);
  private readonly baseUrl = 'https://api.paystack.co';

  constructor(private config: ConfigService) {}

  get configured() {
    return !!this.config.get<string>('PAYSTACK_SECRET_KEY');
  }

  private get secretKey() {
    return this.config.get<string>('PAYSTACK_SECRET_KEY') ?? '';
  }

  private headers() {
    return { Authorization: `Bearer ${this.secretKey}` };
  }

  async initializeTransaction(params: {
    email: string;
    amountKobo: number;
    reference: string;
    callbackUrl: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaystackInitResult> {
    const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo,
        reference: params.reference,
        callback_url: params.callbackUrl,
        currency: this.config.get<string>('PAYSTACK_CURRENCY') ?? 'NGN',
        metadata: params.metadata ?? {},
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url: string; reference: string; access_code: string };
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message ?? `Paystack initialize failed: HTTP ${res.status}`);
    }
    return {
      authorizationUrl: json.data.authorization_url,
      reference: json.data.reference,
      accessCode: json.data.access_code,
    };
  }

  async verifyTransaction(reference: string) {
    const res = await fetch(`${this.baseUrl}/transaction/verify/${reference}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json()) as {
      status?: boolean;
      data?: {
        status: string;
        reference: string;
        amount: number;
        currency: string;
        paid_at: string;
        metadata?: Record<string, unknown>;
        customer?: { email?: string };
      };
      message?: string;
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message ?? `Paystack verify failed: HTTP ${res.status}`);
    }
    return json.data;
  }

  /** Verify the x-paystack-signature header against the raw request body. */
  verifyWebhookSignature(rawBody: Buffer | string, signature: string | undefined): boolean {
    if (!signature || !this.configured) return false;
    const expected = crypto
      .createHmac('sha512', this.secretKey)
      .update(rawBody)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  }
}
