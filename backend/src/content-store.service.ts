import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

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
  private readonly directory = process.env.DATA_DIR || join(process.cwd(), 'data');
  private readonly filePath = join(this.directory, 'site-content.json');
  private writeQueue: Promise<void> = Promise.resolve();
  readonly data: ContentData = { materials: [], posts: [], bulletins: [], purchases: [], portfolio: [] };

  async onModuleInit() {
    await mkdir(this.directory, { recursive: true });
    try {
      const saved = JSON.parse(await readFile(this.filePath, 'utf8')) as Partial<ContentData>;
      this.data.materials = saved.materials ?? [];
      this.data.posts = saved.posts ?? [];
      this.data.bulletins = saved.bulletins ?? [];
      this.data.purchases = saved.purchases ?? [];
      this.data.portfolio = saved.portfolio ?? [];
      this.data.mpesaSettings = saved.mpesaSettings;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      this.logger.error('Could not load persisted content.', error);
      throw error;
    }
  }

  async save() {
    const snapshot = JSON.stringify(this.data, null, 2);
    const write = this.writeQueue.then(async () => {
      const tempPath = `${this.filePath}.${Date.now()}.tmp`;
      await writeFile(tempPath, snapshot, { encoding: 'utf8', mode: 0o600 });
      await rename(tempPath, this.filePath);
    });
    this.writeQueue = write.catch((error: unknown) => {
      this.logger.error('Could not persist content.', error);
    });
    await write;
  }
}
