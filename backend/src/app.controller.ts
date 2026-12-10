import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Logger,
  NotFoundException,
  OnModuleInit,
  Patch,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { DatabaseService } from './database.service.js';
import { AdminAuthGuard, getAdminSession } from './admin-auth.guard.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AppService } from './app.service.js';
import { BlogPost, ContentStoreService, DailyBulletin, MaterialPurchase, PortfolioPosition, PremiumMaterial } from './content-store.service.js';
import { MpesaService } from './mpesa.service.js';
import { MarketDataService } from './market-data.service.js';

const pdfUpload = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (file.mimetype !== 'application/pdf' || extname(file.originalname).toLowerCase() !== '.pdf') {
      callback(new BadRequestException('Only PDF files are accepted.'), false);
      return;
    }
    callback(null, true);
  },
});

@Controller()
export class AppController implements OnModuleInit {
  private readonly logger = new Logger(AppController.name);

  constructor(
    private readonly appService: AppService,
    private readonly content: ContentStoreService,
    private readonly auth: AdminAuthService,
    private readonly mpesa: MpesaService,
    private readonly marketData: MarketDataService,
    private readonly database: DatabaseService,
  ) { }

  async onModuleInit() {
    await this.database.query(`
      CREATE TABLE IF NOT EXISTS material_files (
        material_id UUID PRIMARY KEY,
        content BYTEA NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('admin/markets')
  @UseGuards(AdminAuthGuard)
  async adminMarkets() {
    const snapshot = await this.marketData.getSnapshot();
    return { success: true, ...snapshot, instruments: this.marketData.getInstruments() };
  }

  @Get('admin/portfolio')
  @UseGuards(AdminAuthGuard)
  adminPortfolio() {
    return { success: true, data: this.content.data.portfolio };
  }

  @Post('admin/portfolio')
  @UseGuards(AdminAuthGuard)
  async createPortfolioPosition(@Body() body: Record<string, unknown>) {
    const values = this.portfolioInput(body);
    const now = new Date().toISOString();
    const position: PortfolioPosition = { id: randomUUID(), ...values, createdAt: now, updatedAt: now };
    this.content.data.portfolio.unshift(position);
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.portfolio = this.content.data.portfolio.filter((entry) => entry.id !== position.id);
      throw error;
    }
    return { success: true, data: position };
  }

  @Patch('admin/portfolio/:id')
  @UseGuards(AdminAuthGuard)
  async updatePortfolioPosition(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const position = this.content.data.portfolio.find((entry) => entry.id === id);
    if (!position) throw new NotFoundException('Portfolio position not found.');
    const previous = { ...position };
    Object.assign(position, this.portfolioInput(body), { updatedAt: new Date().toISOString() });
    try {
      await this.content.save();
    } catch (error) {
      Object.assign(position, previous);
      throw error;
    }
    return { success: true, data: position };
  }

  @Delete('admin/portfolio/:id')
  @UseGuards(AdminAuthGuard)
  async deletePortfolioPosition(@Param('id') id: string) {
    const previous = this.content.data.portfolio;
    this.content.data.portfolio = previous.filter((entry) => entry.id !== id);
    if (this.content.data.portfolio.length === previous.length) throw new NotFoundException('Portfolio position not found.');
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.portfolio = previous;
      throw error;
    }
    return { success: true };
  }

  @Get('admin/payments')
  @UseGuards(AdminAuthGuard)
  adminPayments(@Req() request: Request) {
    this.requireAdmin(request);
    const payments = [...this.content.data.purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const data = payments.map((purchase) => ({
      id: purchase.id,
      materialTitle: this.content.data.materials.find((material) => material.id === purchase.materialId)?.title ?? 'Removed material',
      amountKes: purchase.amountKes,
      status: purchase.status,
      receiptNumber: purchase.receiptNumber,
      createdAt: purchase.createdAt,
    }));
    return {
      success: true,
      checkoutConfigured: this.mpesa.isConfigured(),
      summary: {
        total: data.length,
        paid: data.filter((entry) => entry.status === 'paid').length,
        pending: data.filter((entry) => entry.status === 'pending').length,
        failed: data.filter((entry) => entry.status === 'failed').length,
        revenueKes: data.filter((entry) => entry.status === 'paid').reduce((total, entry) => total + entry.amountKes, 0),
      },
      data,
    };
  }

  @Get('admin/mpesa/settings')
  @UseGuards(AdminAuthGuard)
  adminMpesaSettings(@Req() request: Request) {
    this.requireAdmin(request);
    return { success: true, data: this.mpesa.getSettingsStatus() };
  }

  @Put('admin/mpesa/settings')
  @UseGuards(AdminAuthGuard)
  async updateAdminMpesaSettings(@Req() request: Request, @Body() body: Record<string, unknown>) {
    this.requireAdmin(request);
    return { success: true, data: await this.mpesa.updateSettings(body) };
  }

  @Post('assessments')
  assessment(@Body() body: Record<string, unknown>) {
    return { success: true, data: { id: randomUUID(), ...body, createdAt: new Date().toISOString() } };
  }

  @Post('consultations')
  consultation(@Body() body: Record<string, unknown>) {
    return { success: true, data: { id: randomUUID(), ...body, createdAt: new Date().toISOString() } };
  }

  @Post('contact')
  contact(@Body() body: Record<string, unknown>) {
    return { success: true, data: { id: randomUUID(), ...body, createdAt: new Date().toISOString() } };
  }

  @Post('newsletter')
  subscribe(@Body() body: { email?: string }) {
    if (!body.email) throw new BadRequestException('Email is required.');
    return { success: true, message: 'Subscribed successfully' };
  }

  @Post('auth/login')
  login(@Body() body: { email?: string; password?: string }) {
    if (!body.email || !body.password) throw new BadRequestException('Email and password are required.');
    return { success: true, user: { email: body.email }, message: 'Login successful' };
  }

  @Post('auth/register')
  register(@Body() body: { fullName?: string; email?: string; password?: string }) {
    if (!body.fullName || !body.email || !body.password) throw new BadRequestException('Name, email and password are required.');
    return { success: true, user: { fullName: body.fullName, email: body.email }, message: 'Account created successfully' };
  }

  @Post('admin/login')
  async adminLogin(
    @Body() body: { email?: string; password?: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    const principal = body.email && body.password ? await this.auth.verifyCredentials(body.email, body.password) : undefined;
    if (!principal) {
      throw new UnauthorizedException('Invalid admin credentials.');
    }
    const token = this.auth.createSession(principal);
    response.setHeader('Set-Cookie', this.sessionCookie(token, 8 * 60 * 60));
    return { success: true, role: principal.role, name: principal.name };
  }

  @Get('admin/session')
  @UseGuards(AdminAuthGuard)
  adminSession(@Req() request: Request) {
    const principal = this.auth.getSessionPrincipal(getAdminSession(request));
    return { authenticated: true, role: principal?.role, name: principal?.name };
  }

  @Get('admin/users')
  @UseGuards(AdminAuthGuard)
  async listAdminUsers(@Req() request: Request) {
    this.requireAdmin(request);
    return { success: true, data: await this.auth.listUsers() };
  }

  @Post('admin/users')
  @UseGuards(AdminAuthGuard)
  async createAdminUser(
    @Req() request: Request,
    @Body() body: { name?: string; email?: string; password?: string },
  ) {
    this.requireAdmin(request);
    const name = this.requiredText(body.name, 'Name', 120);
    const email = this.requiredText(body.email, 'Email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid email address.');
    if (typeof body.password !== 'string' || body.password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }
    const user = await this.auth.createUser(name, email, body.password);
    return { success: true, data: user };
  }

  @Delete('admin/users/:id')
  @UseGuards(AdminAuthGuard)
  async deleteAdminUser(@Req() request: Request, @Param('id') id: string) {
    this.requireAdmin(request);
    if (!await this.auth.removeUser(id)) throw new NotFoundException('Authorized user not found.');
    return { success: true };
  }

  @Post('admin/logout')
  @UseGuards(AdminAuthGuard)
  adminLogout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.auth.revokeSession(getAdminSession(request));
    response.setHeader('Set-Cookie', this.sessionCookie('', 0));
    return { success: true };
  }

  @Get('admin/materials')
  @UseGuards(AdminAuthGuard)
  listAdminMaterials() {
    return { success: true, data: this.content.data.materials };
  }

  @Post('admin/materials')
  @UseGuards(AdminAuthGuard)
  @UseInterceptors(pdfUpload)
  async createMaterial(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: { title?: string; description?: string; track?: string; priceKes?: string },
  ) {
    if (!file) throw new BadRequestException('Choose a PDF file to upload.');
    if (file.buffer.length < 5 || file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new BadRequestException('The uploaded file is not a valid PDF.');
    }
    const title = this.requiredText(body.title, 'Title', 120);
    const description = this.requiredText(body.description, 'Description', 1000);
    const track = this.requiredText(body.track, 'Financial track', 60);
    const priceKes = Number(body.priceKes);
    if (!Number.isSafeInteger(priceKes) || priceKes < 1 || priceKes > 1_000_000) {
      throw new BadRequestException('Price must be a whole-number amount between KES 1 and KES 1,000,000.');
    }

    const id = randomUUID();
    const fileName = `${id}.pdf`;
    await this.database.query('INSERT INTO material_files (material_id, content) VALUES ($1, $2)', [id, file.buffer]);
    const material: PremiumMaterial = {
      id, title, description, track, priceKes, fileName, createdAt: new Date().toISOString(),
    };
    this.content.data.materials.unshift(material);
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.materials = this.content.data.materials.filter((entry) => entry.id !== id);
      await this.database.query('DELETE FROM material_files WHERE material_id = $1', [id]);
      throw error;
    }
    return { success: true, data: this.publicMaterial(material) };
  }

  @Delete('admin/materials/:id')
  @UseGuards(AdminAuthGuard)
  async deleteMaterial(@Param('id') id: string) {
    const index = this.content.data.materials.findIndex((material) => material.id === id);
    if (index < 0) throw new NotFoundException('Material not found.');
    const [material] = this.content.data.materials.splice(index, 1);
    for (const purchase of this.content.data.purchases.filter((entry) => entry.materialId === id && entry.status !== 'paid')) {
      purchase.status = 'failed';
    }
    await this.content.save();
    await this.database.query('DELETE FROM material_files WHERE material_id = $1', [id]);
    return { success: true };
  }

  @Get('materials')
  listMaterials() {
    return { success: true, data: this.content.data.materials.map((material) => this.publicMaterial(material)) };
  }

  @Post('materials/:id/checkout')
  async startCheckout(
    @Param('id') id: string,
    @Body() body: { email?: string; phone?: string },
  ) {
    const material = this.content.data.materials.find((entry) => entry.id === id);
    if (!material) throw new NotFoundException('Material not found.');
    const email = this.requiredText(body.email, 'Email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid email address.');
    const phone = this.normalizeKenyanPhone(body.phone);
    const response = await this.mpesa.startStkPush({
      phone,
      amountKes: material.priceKes,
      accountReference: `MM-${material.id.slice(0, 8)}`,
      description: material.title,
    });
    const purchase: MaterialPurchase = {
      id: randomUUID(),
      materialId: material.id,
      email,
      phone,
      amountKes: material.priceKes,
      status: 'pending',
      checkoutRequestId: response.CheckoutRequestID,
      merchantRequestId: response.MerchantRequestID,
      createdAt: new Date().toISOString(),
    };
    this.content.data.purchases.push(purchase);
    await this.content.save();
    return {
      success: true,
      purchaseId: purchase.id,
      message: response.CustomerMessage || 'Approve the M-Pesa payment prompt on your phone.',
    };
  }

  @Get('payments/:id/status')
  async getPurchaseStatus(@Param('id') id: string, @Query('email') email?: string) {
    const purchase = this.content.data.purchases.find((entry) => entry.id === id);
    if (!purchase || !email || purchase.email !== email.toLowerCase()) {
      throw new NotFoundException('Purchase not found.');
    }
    if (purchase.status === 'pending' && purchase.callbackAmountKes !== undefined) {
      await this.verifyAndCompletePurchase(purchase);
    }
    return {
      status: purchase.status,
      downloadToken: purchase.status === 'paid' ? purchase.downloadToken : undefined,
      receiptNumber: purchase.status === 'paid' ? purchase.receiptNumber : undefined,
    };
  }

  @Post('payments/mpesa/callback')
  async mpesaCallback(@Body() body: MpesaCallbackBody) {
    const callback = body?.Body?.stkCallback;
    if (!callback?.CheckoutRequestID) return { ResultCode: 0, ResultDesc: 'Callback ignored.' };
    const purchase = this.content.data.purchases.find((entry) =>
      entry.checkoutRequestId === callback.CheckoutRequestID &&
      entry.merchantRequestId === callback.MerchantRequestID,
    );
    if (!purchase || purchase.status !== 'pending') return { ResultCode: 0, ResultDesc: 'Callback acknowledged.' };

    if (Number(callback.ResultCode) !== 0) {
      purchase.status = 'failed';
      await this.content.save();
      return { ResultCode: 0, ResultDesc: 'Callback acknowledged.' };
    }

    const items = callback.CallbackMetadata?.Item ?? [];
    purchase.callbackAmountKes = Number(items.find((item) => item.Name === 'Amount')?.Value);
    purchase.receiptNumber = String(items.find((item) => item.Name === 'MpesaReceiptNumber')?.Value ?? '');
    await this.content.save();
    try {
      await this.verifyAndCompletePurchase(purchase);
    } catch (error) {
      this.logger.error('Could not verify an M-Pesa callback.', error);
    }
    return { ResultCode: 0, ResultDesc: 'Callback acknowledged.' };
  }

  @Get('materials/:id/file')
  async downloadMaterial(
    @Param('id') id: string,
    @Query('token') token: string | undefined,
    @Query('disposition') disposition: string | undefined,
    @Res() response: Response,
  ) {
    const purchase = this.content.data.purchases.find((entry) =>
      entry.materialId === id && entry.status === 'paid' && entry.downloadToken === token,
    );
    if (!purchase) throw new UnauthorizedException('A completed purchase is required to access this PDF.');
    const material = this.content.data.materials.find((entry) => entry.id === id);
    if (!material) throw new NotFoundException('Material not found.');
    const stored = await this.database.query<{ content: Buffer }>(
      'SELECT content FROM material_files WHERE material_id = $1',
      [id],
    );
    const bytes = stored.rows[0]?.content;
    if (!bytes) throw new NotFoundException('The PDF file is missing. Please upload it again.');
    const inline = disposition === 'inline';
    const safeTitle = material.title.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'financial-material';
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${safeTitle}.pdf"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(bytes);
  }

  @Get('blog')
  listBlogPosts() {
    return { success: true, data: this.content.data.posts };
  }

  @Get('blog/:slug')
  getBlogPost(@Param('slug') slug: string) {
    const post = this.content.data.posts.find((entry) => entry.slug === slug);
    if (!post) throw new NotFoundException('Article not found.');
    return { success: true, data: post };
  }

  @Get('admin/blog')
  @UseGuards(AdminAuthGuard)
  listAdminBlogPosts() {
    return { success: true, data: this.content.data.posts };
  }

  @Post('admin/blog')
  @UseGuards(AdminAuthGuard)
  async createBlogPost(@Body() body: { title?: string; track?: string; summary?: string; body?: string }) {
    const title = this.requiredText(body.title, 'Title', 160);
    const track = this.requiredText(body.track, 'Financial track', 60);
    const summary = this.requiredText(body.summary, 'Summary', 400);
    const articleBody = this.requiredText(body.body, 'Article', 40_000);
    const baseSlug = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
    const slug = `${baseSlug || 'article'}-${randomUUID().slice(0, 8)}`;
    const post: BlogPost = { id: randomUUID(), slug, title, track, summary, body: articleBody, publishedAt: new Date().toISOString() };
    this.content.data.posts.unshift(post);
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.posts = this.content.data.posts.filter((entry) => entry.id !== post.id);
      throw error;
    }
    return { success: true, data: post };
  }

  @Delete('admin/blog/:id')
  @UseGuards(AdminAuthGuard)
  async deleteBlogPost(@Param('id') id: string) {
    const previousLength = this.content.data.posts.length;
    this.content.data.posts = this.content.data.posts.filter((post) => post.id !== id);
    if (this.content.data.posts.length === previousLength) throw new NotFoundException('Article not found.');
    await this.content.save();
    return { success: true };
  }

  @Get('bulletins')
  listBulletins() {
    return { success: true, data: this.content.data.bulletins };
  }

  @Get('admin/bulletins')
  @UseGuards(AdminAuthGuard)
  listAdminBulletins() {
    return { success: true, data: this.content.data.bulletins };
  }

  @Post('admin/bulletins')
  @UseGuards(AdminAuthGuard)
  async createBulletin(@Body() body: { title?: string; summary?: string; body?: string }) {
    const bulletin: DailyBulletin = {
      id: randomUUID(),
      title: this.requiredText(body.title, 'Title', 160),
      summary: this.requiredText(body.summary, 'Summary', 400),
      body: this.requiredText(body.body, 'Bulletin', 10_000),
      publishedAt: new Date().toISOString(),
    };
    this.content.data.bulletins.unshift(bulletin);
    try {
      await this.content.save();
    } catch (error) {
      this.content.data.bulletins = this.content.data.bulletins.filter((entry) => entry.id !== bulletin.id);
      throw error;
    }
    return { success: true, data: bulletin };
  }

  @Delete('admin/bulletins/:id')
  @UseGuards(AdminAuthGuard)
  async deleteBulletin(@Param('id') id: string) {
    const previousLength = this.content.data.bulletins.length;
    this.content.data.bulletins = this.content.data.bulletins.filter((bulletin) => bulletin.id !== id);
    if (this.content.data.bulletins.length === previousLength) throw new NotFoundException('Bulletin not found.');
    await this.content.save();
    return { success: true };
  }

  private requireAdmin(request: Request) {
    const principal = this.auth.getSessionPrincipal(getAdminSession(request));
    if (principal?.role !== 'admin') throw new ForbiddenException('Only the administrator can manage authorized users.');
  }

  private portfolioInput(body: Record<string, unknown>): Omit<PortfolioPosition, 'id' | 'createdAt' | 'updatedAt'> {
    const name = this.requiredText(body.name, 'Name', 120);
    const symbol = this.requiredText(body.symbol, 'Symbol', 24).toUpperCase();
    const instrument = this.marketData.getInstruments().find((entry) => entry.symbol === symbol && entry.portfolioEligible);
    if (!instrument) throw new BadRequestException('Choose a supported portfolio instrument.');
    if (body.assetClass !== instrument.category) throw new BadRequestException('Asset class must match the selected instrument.');

    const units = Number(body.units);
    const costBasisKes = Number(body.costBasisKes);
    if (!Number.isFinite(units) || units <= 0 || units > 1_000_000_000) {
      throw new BadRequestException('Units must be a positive number.');
    }
    if (!Number.isFinite(costBasisKes) || costBasisKes <= 0 || costBasisKes > 1_000_000_000_000) {
      throw new BadRequestException('Cost basis must be a positive amount in KES.');
    }
    return { name, symbol, assetClass: instrument.category as PortfolioPosition['assetClass'], units, costBasisKes };
  }

  private async verifyAndCompletePurchase(purchase: MaterialPurchase) {
    const verification = await this.mpesa.verifyCheckout(purchase.checkoutRequestId);
    if (String(verification.ResultCode) !== '0') return;
    if (purchase.callbackAmountKes !== purchase.amountKes || !purchase.receiptNumber) {
      purchase.status = 'failed';
      await this.content.save();
      return;
    }
    purchase.status = 'paid';
    purchase.downloadToken ??= randomBytes(32).toString('base64url');
    await this.content.save();
  }

  private publicMaterial(material: PremiumMaterial) {
    const { id, title, description, track, priceKes, createdAt } = material;
    return { id, title, description, track, priceKes, currency: 'KES', createdAt };
  }

  private requiredText(value: unknown, label: string, maximumLength: number) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > maximumLength) {
      throw new BadRequestException(`${label} is required and must be at most ${maximumLength} characters.`);
    }
    return value.trim();
  }

  private normalizeKenyanPhone(value: unknown) {
    if (typeof value !== 'string') throw new BadRequestException('Enter a valid Kenyan mobile number.');
    const digits = value.replace(/\D/g, '');
    const normalized = digits.startsWith('0') ? `254${digits.slice(1)}` : digits.startsWith('254') ? digits : '';
    if (!/^254[17]\d{8}$/.test(normalized)) throw new BadRequestException('Enter a valid Kenyan mobile number.');
    return normalized;
  }

  private sessionCookie(token: string, maxAge: number) {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    return `admin_session=${token}; HttpOnly; SameSite=Lax; Path=/api/admin; Max-Age=${maxAge}${secure}`;
  }
}

interface MpesaCallbackBody {
  Body?: {
    stkCallback?: {
      CheckoutRequestID?: string;
      MerchantRequestID?: string;
      ResultCode?: number | string;
      CallbackMetadata?: { Item?: Array<{ Name?: string; Value?: string | number }> };
    };
  };
}