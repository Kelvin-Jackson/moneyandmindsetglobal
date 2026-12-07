import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStoreService } from './content-store.service.js';
import { MpesaService } from './mpesa.service.js';

const encryptionKey = Buffer.alloc(32, 7).toString('base64');

function createService() {
    const content = {
        data: { mpesaSettings: undefined },
        save: vi.fn(async () => undefined),
    } as unknown as ContentStoreService;
    return { service: new MpesaService(content), content };
}

const credentials = {
    consumerKey: 'sandbox-consumer-key',
    consumerSecret: 'sandbox-consumer-secret',
    shortcode: '123456',
    passkey: 'sandbox-passkey',
    callbackUrl: 'https://payments.example.com/api/payments/mpesa/callback',
    environment: 'sandbox' as const,
};

beforeEach(() => {
    vi.stubEnv('MPESA_CONFIG_ENCRYPTION_KEY', encryptionKey);
    vi.stubEnv('MPESA_ENV', 'sandbox');
    vi.stubEnv('MPESA_CONSUMER_KEY', '');
    vi.stubEnv('MPESA_CONSUMER_SECRET', '');
    vi.stubEnv('MPESA_SHORTCODE', '');
    vi.stubEnv('MPESA_PASSKEY', '');
    vi.stubEnv('MPESA_CALLBACK_URL', '');
});

afterEach(() => vi.unstubAllEnvs());

describe('MpesaService settings', () => {
    it('encrypts credentials and only returns non-secret status', async () => {
        const { service, content } = createService();

        const status = await service.updateSettings(credentials);

        expect(status).toMatchObject({
            configured: true,
            encryptionAvailable: true,
            savedInPortal: true,
            environment: 'sandbox',
            callbackUrl: credentials.callbackUrl,
        });
        expect(JSON.stringify(content.data.mpesaSettings)).not.toContain(credentials.consumerKey);
        expect(JSON.stringify(content.data.mpesaSettings)).not.toContain(credentials.consumerSecret);
        expect(JSON.stringify(status)).not.toContain(credentials.passkey);
    });

    it('preserves saved secret values when the form leaves them blank', async () => {
        const { service } = createService();
        await service.updateSettings(credentials);

        const status = await service.updateSettings({
            callbackUrl: credentials.callbackUrl,
            environment: 'production',
        });

        expect(status.configured).toBe(true);
        expect(status.environment).toBe('production');
        expect(service.isConfigured()).toBe(true);
    });

    it('rejects non-HTTPS callbacks', async () => {
        const { service } = createService();

        await expect(service.updateSettings({ ...credentials, callbackUrl: 'http://localhost/callback' }))
            .rejects.toThrow('M-Pesa callback URL must use HTTPS.');
    });

    it('requires the server encryption key before saving secrets', async () => {
        vi.stubEnv('MPESA_CONFIG_ENCRYPTION_KEY', '');
        const { service } = createService();

        await expect(service.updateSettings(credentials))
            .rejects.toThrow('Set a valid 32-byte base64 MPESA_CONFIG_ENCRYPTION_KEY on the server first.');
        expect(service.getSettingsStatus().encryptionAvailable).toBe(false);
    });

    it('reports saved credentials as unreadable when the encryption key changes', async () => {
        const { service, content } = createService();
        await service.updateSettings(credentials);
        vi.stubEnv('MPESA_CONFIG_ENCRYPTION_KEY', Buffer.alloc(32, 8).toString('base64'));

        expect(service.getSettingsStatus()).toMatchObject({
            savedInPortal: true,
            encryptionAvailable: true,
            decryptable: false,
            configured: false,
        });
        expect(content.data.mpesaSettings).toBeDefined();
    });
});