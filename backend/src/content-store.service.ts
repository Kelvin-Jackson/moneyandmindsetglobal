import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service.js';

export interface PremiumMaterial {
  id: string;
  title: string;
  description: string;
  track: string;
  priceKes: number;
  fileName: string;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  track: string;
  summary: string;
  body: string;
  publishedAt: string;
}

export interface DailyBulletin {
  id: string;
  title: string;
  summary: string;
  body: string;
  publishedAt: string;
}

export interface MaterialPurchase {
  id: string;
  materialId: string;
  email: string;
  phone: string;
  amountKes: number;
  status: 'pending' | 'paid' | 'failed';
  checkoutRequestId: string;
  merchantRequestId: string;
  callbackAmountKes?: number;
  downloadToken?: string;
  receiptNumber?: string;
  createdAt: string;
}

export interface PortfolioPosition {
  id: string;
  name: string;
  symbol: string;
  assetClass: 'Equity' | 'Fixed income' | 'Commodity' | 'Digital asset';
  units: number;
  costBasisKes: number;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedMpesaSettings {
  iv: string;
  authTag: string;
  ciphertext: string;
}

interface ContentData {
  materials: PremiumMaterial[];
  posts: BlogPost[];
  bulletins: DailyBulletin[];
  purchases: MaterialPurchase[];
  portfolio: PortfolioPosition[];
  mpesaSettings?: EncryptedMpesaSettings;
}

@Injectable()
export class ContentStoreService implements OnModuleInit {
  private readonly logger = new Logger(ContentStoreService.name);
  private writeQueue: Promise<void> = Promise.resolve();
  readonly data: ContentData = { materials: [], posts: [], bulletins: [], purchases: [], portfolio: [] };

  constructor(private readonly database: DatabaseService) {}

  async onModuleInit() {
    await this.database.query(`
      CREATE TABLE IF NOT EXISTS site_content (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    const result = await this.database.query<{ data: Partial<ContentData> }>(
      'SELECT data FROM site_content WHERE id = 1',
    );
    const saved = result.rows[0]?.data;
    if (!saved) return;
    this.data.materials = saved.materials ?? [];
    this.data.posts = saved.posts ?? [];
    this.data.bulletins = saved.bulletins ?? [];
    this.data.purchases = saved.purchases ?? [];
    this.data.portfolio = saved.portfolio ?? [];
    this.data.mpesaSettings = saved.mpesaSettings;
  }

  async save() {
    const snapshot = JSON.stringify(this.data);
    const write = this.writeQueue.then(async () => {
      await this.database.query(
        `INSERT INTO site_content (id, data, updated_at) VALUES (1, $1::jsonb, now())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [snapshot],
      );
    });
    this.writeQueue = write.catch((error: unknown) => {
      this.logger.error('Could not persist content.', error);
    });
    await write;
  }
}