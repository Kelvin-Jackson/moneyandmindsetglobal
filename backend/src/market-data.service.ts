import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface MarketInstrument {
    symbol: string;
    name: string;
    category: 'Index' | 'Currency' | 'Commodity' | 'Digital asset' | 'Equity' | 'Fixed income';
    currency: string;
    portfolioEligible: boolean;
}

export interface MarketQuote extends MarketInstrument {
    price: number;
    change: number;
    changePercent: number;
    marketTime: string | null;
}

const INSTRUMENTS: MarketInstrument[] = [
    { symbol: '^GSPC', name: 'S&P 500', category: 'Index', currency: 'USD', portfolioEligible: false },
    { symbol: '^IXIC', name: 'Nasdaq Composite', category: 'Index', currency: 'USD', portfolioEligible: false },
    { symbol: '^DJI', name: 'Dow Jones Industrial Average', category: 'Index', currency: 'USD', portfolioEligible: false },
    { symbol: 'USDKES=X', name: 'US dollar / Kenyan shilling', category: 'Currency', currency: 'KES', portfolioEligible: false },
    { symbol: 'GC=F', name: 'Gold futures', category: 'Commodity', currency: 'USD', portfolioEligible: true },
    { symbol: 'BTC-USD', name: 'Bitcoin', category: 'Digital asset', currency: 'USD', portfolioEligible: true },
    { symbol: 'SPY', name: 'SPDR S&P 500 ETF', category: 'Equity', currency: 'USD', portfolioEligible: true },
    { symbol: 'QQQ', name: 'Invesco QQQ ETF', category: 'Equity', currency: 'USD', portfolioEligible: true },
    { symbol: 'BND', name: 'Vanguard Total Bond Market ETF', category: 'Fixed income', currency: 'USD', portfolioEligible: true },
    { symbol: 'AAPL', name: 'Apple Inc.', category: 'Equity', currency: 'USD', portfolioEligible: true },
];

interface YahooChartPayload {
    chart?: {
        result?: Array<{
            meta?: {
                regularMarketPrice?: number;
                chartPreviousClose?: number;
                previousClose?: number;
                regularMarketTime?: number;
            };
        }>;
    };
}

export interface MarketSnapshot {
    data: MarketQuote[];
    unavailable: string[];
    fetchedAt: string;
    stale: boolean;
}

@Injectable()
export class MarketDataService {
    private cache: { expiresAt: number; snapshot: MarketSnapshot } | null = null;

    getInstruments() {
        return INSTRUMENTS;
    }

    async getSnapshot(): Promise<MarketSnapshot> {
        const now = Date.now();
        if (this.cache && this.cache.expiresAt > now) return this.cache.snapshot;

        const results = await Promise.all(INSTRUMENTS.map(async (instrument) => {
            try {
                return await this.getQuote(instrument);
            } catch {
                return null;
            }
        }));
        const data = results.filter((quote): quote is MarketQuote => quote !== null);
        const unavailable = INSTRUMENTS.filter((_instrument, index) => results[index] === null).map((instrument) => instrument.symbol);

        if (data.length === 0 && this.cache) return { ...this.cache.snapshot, stale: true };
        if (data.length === 0) throw new ServiceUnavailableException('Market quotes are temporarily unavailable.');

        const snapshot: MarketSnapshot = { data, unavailable, fetchedAt: new Date().toISOString(), stale: false };
        this.cache = { expiresAt: now + 60_000, snapshot };
        return snapshot;
    }

    private async getQuote(instrument: MarketInstrument): Promise<MarketQuote> {
        const url = new URL(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instrument.symbol)}`);
        url.searchParams.set('range', '5d');
        url.searchParams.set('interval', '1d');
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; MoneyAndMindsetGlobal/1.0)',
                Referer: 'https://finance.yahoo.com/',
            },
            signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) throw new Error('Market data request failed.');

        const payload = await response.json() as YahooChartPayload;
        const meta = payload.chart?.result?.[0]?.meta;
        const price = Number(meta?.regularMarketPrice);
        const previousClose = Number(meta?.chartPreviousClose ?? meta?.previousClose);
        if (!Number.isFinite(price) || !Number.isFinite(previousClose) || previousClose === 0) {
            throw new Error('Market quote is incomplete.');
        }

        return {
            ...instrument,
            price,
            change: price - previousClose,
            changePercent: ((price - previousClose) / previousClose) * 100,
            marketTime: meta?.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
        };
    }
}