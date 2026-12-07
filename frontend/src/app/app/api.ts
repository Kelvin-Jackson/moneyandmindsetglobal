import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface PremiumMaterial {
  id: string;
  title: string;
  description: string;
  track: string;
  priceKes: number;
  currency: 'KES';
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

export interface AuthorizedUser {
  id: string;
  name: string;
  email: string;
  role: 'author';
  createdAt: string;
}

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

export interface PortfolioPositionInput {
  name: string;
  symbol: string;
  assetClass: PortfolioPosition['assetClass'];
  units: number;
  costBasisKes: number;
}

export interface AdminPayment {
  id: string;
  materialTitle: string;
  amountKes: number;
  status: 'pending' | 'paid' | 'failed';
  receiptNumber?: string;
  createdAt: string;
}

export interface AdminPaymentSummary {
  total: number;
  paid: number;
  pending: number;
  failed: number;
  revenueKes: number;
}

export interface MpesaSettingsStatus {
  configured: boolean;
  encryptionAvailable: boolean;
  savedInPortal: boolean;
  decryptable: boolean;
  environment: 'sandbox' | 'production';
  callbackUrl: string;
}

export interface MpesaSettingsInput {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  environment: 'sandbox' | 'production';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = '/api';

  assessment(data: unknown) { return this.http.post(`${this.baseUrl}/assessments`, data); }
  consultation(data: unknown) { return this.http.post(`${this.baseUrl}/consultations`, data); }
  contact(data: unknown) { return this.http.post(`${this.baseUrl}/contact`, data); }
  newsletter(email: string) { return this.http.post(`${this.baseUrl}/newsletter`, { email }); }
  login(data: unknown) { return this.http.post(`${this.baseUrl}/auth/login`, data); }
  register(data: unknown) { return this.http.post(`${this.baseUrl}/auth/register`, data); }
  materials() { return this.http.get<{ success: boolean; data: PremiumMaterial[] }>(`${this.baseUrl}/materials`); }
  blogPosts() { return this.http.get<{ success: boolean; data: BlogPost[] }>(`${this.baseUrl}/blog`); }
  bulletins() { return this.http.get<{ success: boolean; data: DailyBulletin[] }>(`${this.baseUrl}/bulletins`); }
  startMaterialCheckout(id: string, data: { email: string; phone: string }) {
    return this.http.post<{ success: boolean; purchaseId: string; message: string }>(`${this.baseUrl}/materials/${id}/checkout`, data);
  }
  purchaseStatus(id: string, email: string) {
    return this.http.get<{ status: 'pending' | 'paid' | 'failed'; downloadToken?: string; receiptNumber?: string }>(
      `${this.baseUrl}/payments/${id}/status`, { params: { email } }
    );
  }
  adminMarkets() {
    return this.http.get<{ success: boolean; data: MarketQuote[]; unavailable: string[]; fetchedAt: string; stale: boolean; instruments: MarketInstrument[] }>(`${this.baseUrl}/admin/markets`, { withCredentials: true });
  }
  adminPortfolio() {
    return this.http.get<{ success: boolean; data: PortfolioPosition[] }>(`${this.baseUrl}/admin/portfolio`, { withCredentials: true });
  }
  createPortfolioPosition(data: PortfolioPositionInput) {
    return this.http.post<{ success: boolean; data: PortfolioPosition }>(`${this.baseUrl}/admin/portfolio`, data, { withCredentials: true });
  }
  updatePortfolioPosition(id: string, data: PortfolioPositionInput) {
    return this.http.patch<{ success: boolean; data: PortfolioPosition }>(`${this.baseUrl}/admin/portfolio/${id}`, data, { withCredentials: true });
  }
  deletePortfolioPosition(id: string) {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/admin/portfolio/${id}`, { withCredentials: true });
  }
  adminPayments() {
    return this.http.get<{ success: boolean; checkoutConfigured: boolean; summary: AdminPaymentSummary; data: AdminPayment[] }>(`${this.baseUrl}/admin/payments`, { withCredentials: true });
  }
  adminMpesaSettings() {
    return this.http.get<{ success: boolean; data: MpesaSettingsStatus }>(`${this.baseUrl}/admin/mpesa/settings`, { withCredentials: true });
  }
  saveAdminMpesaSettings(data: MpesaSettingsInput) {
    return this.http.put<{ success: boolean; data: MpesaSettingsStatus }>(`${this.baseUrl}/admin/mpesa/settings`, data, { withCredentials: true });
  }
  materialFileUrl(id: string, token: string, disposition: 'inline' | 'attachment') {
    return `${this.baseUrl}/materials/${id}/file?token=${encodeURIComponent(token)}&disposition=${disposition}`;
  }
  adminLogin(data: { email: string; password: string }) {
    return this.http.post<{ success: boolean; role: 'admin' | 'author'; name: string }>(`${this.baseUrl}/admin/login`, data, { withCredentials: true });
  }
  adminSession() { return this.http.get<{ authenticated: boolean; role?: 'admin' | 'author'; name?: string }>(`${this.baseUrl}/admin/session`, { withCredentials: true }); }
  adminLogout() { return this.http.post<{ success: boolean }>(`${this.baseUrl}/admin/logout`, {}, { withCredentials: true }); }
  adminUsers() {
    return this.http.get<{ success: boolean; data: AuthorizedUser[] }>(`${this.baseUrl}/admin/users`, { withCredentials: true });
  }
  createAdminUser(data: { name: string; email: string; password: string }) {
    return this.http.post<{ success: boolean; data: AuthorizedUser }>(`${this.baseUrl}/admin/users`, data, { withCredentials: true });
  }
  deleteAdminUser(id: string) {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/admin/users/${id}`, { withCredentials: true });
  }
  adminMaterials() {
    return this.http.get<{ success: boolean; data: PremiumMaterial[] }>(`${this.baseUrl}/admin/materials`, { withCredentials: true });
  }
  uploadAdminMaterial(data: FormData) {
    return this.http.post<{ success: boolean; data: PremiumMaterial }>(`${this.baseUrl}/admin/materials`, data, { withCredentials: true });
  }
  deleteAdminMaterial(id: string) {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/admin/materials/${id}`, { withCredentials: true });
  }
  adminBlogPosts() {
    return this.http.get<{ success: boolean; data: BlogPost[] }>(`${this.baseUrl}/admin/blog`, { withCredentials: true });
  }
  createAdminBlogPost(data: Omit<BlogPost, 'id' | 'slug' | 'publishedAt'>) {
    return this.http.post<{ success: boolean; data: BlogPost }>(`${this.baseUrl}/admin/blog`, data, { withCredentials: true });
  }
  deleteAdminBlogPost(id: string) {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/admin/blog/${id}`, { withCredentials: true });
  }
  adminBulletins() {
    return this.http.get<{ success: boolean; data: DailyBulletin[] }>(`${this.baseUrl}/admin/bulletins`, { withCredentials: true });
  }
  createAdminBulletin(data: Omit<DailyBulletin, 'id' | 'publishedAt'>) {
    return this.http.post<{ success: boolean; data: DailyBulletin }>(`${this.baseUrl}/admin/bulletins`, data, { withCredentials: true });
  }
  deleteAdminBulletin(id: string) {
    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/admin/bulletins/${id}`, { withCredentials: true });
  }
}
