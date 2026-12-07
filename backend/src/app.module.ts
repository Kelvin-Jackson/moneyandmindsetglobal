import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ContentStoreService } from './content-store.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminAuthGuard } from './admin-auth.guard.js';
import { DatabaseService } from './database.service.js';
import { MpesaService } from './mpesa.service.js';
import { MarketDataService } from './market-data.service.js';

@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService, ContentStoreService, DatabaseService, AdminAuthService, AdminAuthGuard, MpesaService, MarketDataService],
})
export class AppModule { }
