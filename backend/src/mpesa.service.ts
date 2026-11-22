import { Injectable, ServiceUnavailableException } from '@nestjs/common';

interface MpesaEnvironment {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  baseUrl: string;
}

@Injectable()
export class MpesaService {
  async startStkPush(input: { phone: string; amountKes: number; accountReference: string; description: string }) {
    const config = this.getConfig();
    const timestamp = this.timestamp();
    const password = Buffer.from(`${config.shortcode}${config.passkey}${timestamp}`).toString('base64');
    const response = await this.request(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await this.accessToken(config)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: input.amountKes,
        PartyA: input.phone,
        PartyB: config.shortcode,
        PhoneNumber: input.phone,
        CallBackURL: config.callbackUrl,
        AccountReference: input.accountReference,
        TransactionDesc: input.description.slice(0, 100),
      }),
    });
    if (!response.CheckoutRequestID || !response.MerchantRequestID) {
      throw new ServiceUnavailableException(response.errorMessage || 'M-Pesa did not create a checkout request.');
    }
    return response as { CheckoutRequestID: string; MerchantRequestID: string; CustomerMessage?: string };
  }

  async verifyCheckout(checkoutRequestId: string) {
    const config = this.getConfig();
    const timestamp = this.timestamp();
    const password = Buffer.from(`${config.shortcode}${config.passkey}${timestamp}`).toString('base64');
    return this.request(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await this.accessToken(config)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
  }

  private getConfig(): MpesaEnvironment {
    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    const shortcode = process.env.MPESA_SHORTCODE;
    const passkey = process.env.MPESA_PASSKEY;
    const callbackUrl = process.env.MPESA_CALLBACK_URL;
    if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackUrl) {
      throw new ServiceUnavailableException('M-Pesa checkout is not configured on the server.');
    }
    if (!callbackUrl.startsWith('https://')) {
      throw new ServiceUnavailableException('M-Pesa callback URL must use HTTPS.');
    }
    const baseUrl = process.env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
    return { consumerKey, consumerSecret, shortcode, passkey, callbackUrl, baseUrl };
  }

  private async accessToken(config: MpesaEnvironment) {
    const authorization = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString('base64');
    const response = await this.request(`${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${authorization}` },
    });
    if (typeof response.access_token !== 'string') {
      throw new ServiceUnavailableException('Could not authenticate with M-Pesa.');
    }
    return response.access_token as string;
  }

  private async request(url: string, init: RequestInit) {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000) });
    } catch {
      throw new ServiceUnavailableException('Could not reach the M-Pesa service.');
    }
    const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) {
      throw new ServiceUnavailableException('M-Pesa rejected the request. Check the server configuration.');
    }
    return payload;
  }

  private timestamp() {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  }
}
