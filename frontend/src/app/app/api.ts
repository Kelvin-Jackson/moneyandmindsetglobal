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

export interface AuthorizedUser {
  id: string;
  name: string;
  email: string;
  role: 'author';
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:3000/api';

  assessment(data: unknown) { return this.http.post(`${this.baseUrl}/assessments`, data); }
  consultation(data: unknown) { return this.http.post(`${this.baseUrl}/consultations`, data); }
  contact(data: unknown) { return this.http.post(`${this.baseUrl}/contact`, data); }
  newsletter(email: string) { return this.http.post(`${this.baseUrl}/newsletter`, { email }); }
  login(data: unknown) { return this.http.post(`${this.baseUrl}/auth/login`, data); }
  register(data: unknown) { return this.http.post(`${this.baseUrl}/auth/register`, data); }
  materials() { return this.http.get<{ success: boolean; data: PremiumMaterial[] }>(`${this.baseUrl}/materials`); }
  blogPosts() { return this.http.get<{ success: boolean; data: BlogPost[] }>(`${this.baseUrl}/blog`); }
  startMaterialCheckout(id: string, data: { email: string; phone: string }) {
    return this.http.post<{ success: boolean; purchaseId: string; message: string }>(`${this.baseUrl}/materials/${id}/checkout`, data);
  }
  purchaseStatus(id: string, email: string) {
    return this.http.get<{ status: 'pending' | 'paid' | 'failed'; downloadToken?: string; receiptNumber?: string }>(
      `${this.baseUrl}/payments/${id}/status`, { params: { email } }
    );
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
}
