import { afterEach, describe, expect, it, vi } from 'vitest';
import { MarketDataService } from './market-data.service.js';

afterEach(() => vi.unstubAllGlobals());

describe('MarketDataService', () => {
    it('parses delayed quotes and reuses the short-lived cache', async () => {
        const fetchMock = vi.fn(async () => new Response(JSON.stringify({
            chart: { result: [{ meta: { regularMarketPrice: 102, chartPreviousClose: 100, regularMarketTime: 1_800_000_000 } }] },
        }), { status: 200, headers: { 'content-type': 'application/json' } }));
        vi.stubGlobal('fetch', fetchMock);
        const service = new MarketDataService();

        const first = await service.getSnapshot();
        const second = await service.getSnapshot();

        expect(first.data[0]).toMatchObject({ price: 102, change: 2, changePercent: 2 });
        expect(first.data).toHaveLength(10);
        expect(first.unavailable).toEqual([]);
        expect(second).toBe(first);
        expect(fetchMock).toHaveBeenCalledTimes(10);
    });

    it('reports an unavailable feed when every quote request fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ chart: { result: [] } }), { status: 200 })));
        const service = new MarketDataService();

        await expect(service.getSnapshot()).rejects.toThrow('Market quotes are temporarily unavailable.');
    });
});