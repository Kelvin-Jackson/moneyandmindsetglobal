import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ContentStoreService, EncryptedMpesaSettings } from './content-store.service.js';

interface MpesaEnvironment {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  baseUrl: string;
  environment: 'sandbox' | 'production';
}

export interface MpesaSettingsInput {
  consumerKey?: unknown;
  consumerSecret?: unknown;
  shortcode?: unknown;
  passkey?: unknown;
  callbackUrl?: unknown;
  environment?: unknown;
}

interface MpesaCredentials {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  environment: 'sandbox' | 'production';
}

@Injectable()
export class MpesaService {
  constructor(private readonly content: ContentStoreService) { }

  isConfigured() {
    try {
      this.getConfig();
      return true;
    } catch {
      return false;
    }
  }

  getSettingsStatus() {
    let config: MpesaCredentials | null = null;
    let decryptable = true;
    try {
      config = this.readCredentials();
    } catch {
      config = null;
      decryptable = false;
    }
    return {
      configured: Boolean(config && this.isValidCredentials(config) && config.callbackUrl.startsWith('https://')),
      encryptionAvailable: this.hasEncryptionKey(),
      savedInPortal: Boolean(this.content.data.mpesaSettings),
      decryptable,
      environment: config?.environment ?? this.defaultEnvironment(),
      callbackUrl: config?.callbackUrl ?? '',
    };
  }

  async updateSettings(input: MpesaSettingsInput) {
    const key = this.encryptionKey();
    const current = this.readCredentials();
    const environment = input.environment === undefined || input.environment === ''
      ? current?.environment ?? this.defaultEnvironment()
      : input.environment;
    if (environment !== 'sandbox' && environment !== 'production') {
      throw new BadRequestException('Choose sandbox or production for the M-Pesa environment.');
    }

    const credentials: MpesaCredentials = {
      consumerKey: this.inputValue(input.consumerKey) || current?.consumerKey || '',
      consumerSecret: this.inputValue(input.consumerSecret) || current?.consumerSecret || '',
      shortcode: this.inputValue(input.shortcode) || current?.shortcode || '',
      passkey: this.inputValue(input.passkey) || current?.passkey || '',
      callbackUrl: this.inputValue(input.callbackUrl) || current?.callbackUrl || '',
      environment,
    };
    if (!credentials.consumerKey || !credentials.consumerSecret || !credentials.shortcode || !credentials.passkey || !credentials.callbackUrl) {
      throw new BadRequestException('Enter all M-Pesa credentials and the callback URL before saving.');
    }
    if (!/^\d{5,7}$/.test(credentials.shortcode)) {
      throw new BadRequestException('The M-Pesa shortcode must contain 5 to 7 digits.');
    }
    let callback: URL;
    try {
      callback = new URL(credentials.callbackUrl);
    } catch {
      throw new BadRequestException('Enter a valid publicly reachable callback URL.');
    }
    if (callback.protocol !== 'https:') {
      throw new BadRequestException('M-Pesa callback URL must use HTTPS.');
    }

    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(credentials), 'utf8'), cipher.final()]);
    const encrypted: EncryptedMpesaSettings = {
      iv: iv.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
      ciphertext: ciphertext.toString('base64'),
    };
    const previous = this.content.data.mpesaSettings;
    this.content.data.mpesaSettings = encrypted;
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.mpesaSettings = previous;
      throw error;
    }
    return this.getSettingsStatus();
  }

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
    const credentials = this.readCredentials();
    if (!credentials || !this.isValidCredentials(credentials)) {
      throw new ServiceUnavailableException('M-Pesa checkout is not configured on the server.');
    }
    if (!credentials.callbackUrl.startsWith('https://')) {
      throw new ServiceUnavailableException('M-Pesa callback URL must use HTTPS.');
    }
    const baseUrl = credentials.environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
    return { ...credentials, baseUrl };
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

  private readCredentials(): MpesaCredentials | null {
    const encrypted = this.content.data.mpesaSettings;
    if (encrypted) {
      try {
        const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(encrypted.iv, 'base64'));
        decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));
        const plaintext = Buffer.concat([
          decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
          decipher.final(),
        ]).toString('utf8');
        return JSON.parse(plaintext) as MpesaCredentials;
      } catch {
        throw new ServiceUnavailableException('Saved M-Pesa credentials could not be decrypted. Check that the encryption key has not changed.');
      }
    }
    const { MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_CALLBACK_URL } = process.env;
    if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET || !MPESA_SHORTCODE || !MPESA_PASSKEY || !MPESA_CALLBACK_URL) return null;
    return {
      consumerKey: MPESA_CONSUMER_KEY,
      consumerSecret: MPESA_CONSUMER_SECRET,
      shortcode: MPESA_SHORTCODE,
      passkey: MPESA_PASSKEY,
      callbackUrl: MPESA_CALLBACK_URL,
      environment: this.defaultEnvironment(),
    };
  }

  private isValidCredentials(credentials: MpesaCredentials) {
    let callbackIsValid = false;
    try {
      callbackIsValid = new URL(credentials.callbackUrl).protocol === 'https:';
    } catch {
      callbackIsValid = false;
    }
    return Boolean(
      credentials.consumerKey.trim() && credentials.consumerSecret.trim() && credentials.shortcode.trim() &&
      credentials.passkey.trim() && credentials.callbackUrl.trim() &&
      /^\d{5,7}$/.test(credentials.shortcode) && callbackIsValid &&
      (credentials.environment === 'sandbox' || credentials.environment === 'production'),
    );
  }

  private inputValue(value: unknown) {
    return typeof value === 'string' ? value.trim() : '';
  }

  private defaultEnvironment(): 'sandbox' | 'production' {
    return process.env.MPESA_ENV === 'production' ? 'production' : 'sandbox';
  }

  private hasEncryptionKey() {
    try {
      this.encryptionKey();
      return true;
    } catch {
      return false;
    }
  }

  private encryptionKey() {
    const encoded = process.env.MPESA_CONFIG_ENCRYPTION_KEY?.trim();
    const key = encoded ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
    if (!encoded || key.length !== 32 || key.toString('base64') !== encoded) {
      throw new ServiceUnavailableException('Set a valid 32-byte base64 MPESA_CONFIG_ENCRYPTION_KEY on the server first.');
    }
    return key;
  }
}
