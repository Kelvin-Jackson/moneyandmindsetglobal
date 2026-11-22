import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ContentStoreService } from './content-store.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminAuthGuard } from './admin-auth.guard.js';
import { MpesaService } from './mpesa.service.js';

@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService, ContentStoreService, AdminAuthService, AdminAuthGuard, MpesaService],
})
export class AppModule {}
