import { describe, expect, it } from 'vitest';
import { createHmac } from 'crypto';
import { PaystackService } from './paystack.service';
import { ConfigService } from '@nestjs/config';

function service(secret = 'sk_test_secret') {
  const config = { get: (k: string) => (k === 'PAYSTACK_SECRET_KEY' ? secret : undefined) };
  return new PaystackService(config as unknown as ConfigService);
}

describe('PaystackService.verifyWebhookSignature', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'abc' } });

  it('accepts a valid HMAC-SHA512 signature', () => {
    const sig = createHmac('sha512', 'sk_test_secret').update(body).digest('hex');
    expect(service().verifyWebhookSignature(body, sig)).toBe(true);
  });

  it('rejects an invalid signature', () => {
    expect(service().verifyWebhookSignature(body, 'deadbeef')).toBe(false);
  });

  it('rejects when signature is missing', () => {
    expect(service().verifyWebhookSignature(body, undefined)).toBe(false);
  });

  it('rejects when paystack is not configured', () => {
    const sig = createHmac('sha512', 'sk_test_secret').update(body).digest('hex');
    expect(service('').verifyWebhookSignature(body, sig)).toBe(false);
  });
});
