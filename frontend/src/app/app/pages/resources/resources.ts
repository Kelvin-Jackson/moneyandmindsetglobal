import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe } from '@angular/common';
import { Subscription, concatMap, filter, interval, take } from 'rxjs';
import { ApiService, BlogPost, DailyBulletin, PremiumMaterial } from '../../api';

@Component({
  imports: [FormsModule, CurrencyPipe],
  selector: 'app-resources',
  styleUrl: './resources.scss',
  templateUrl: './resources.html',
})
export class Resources implements OnInit, OnDestroy {
  email = '';
  blogPosts: BlogPost[] = [];
  bulletins: DailyBulletin[] = [];
  materials: PremiumMaterial[] = [];
  selectedArticle: BlogPost | null = null;
  selectedMaterial: PremiumMaterial | null = null;
  purchase = { email: '', phone: '' };
  purchaseId = '';
  downloadToken = '';
  purchaseMessage = '';
  catalogError = '';
  bulletinError = '';
  calculator = { startingBalance: 10000, monthlyContribution: 5000, annualReturn: 8, years: 10 };
  private polling?: Subscription;

  constructor(public api: ApiService) {}

  ngOnInit() {
    this.api.blogPosts().subscribe({
      next: (response) => this.blogPosts = response.data,
      error: () => this.catalogError = 'Daily articles are temporarily unavailable.'
    });
    this.api.materials().subscribe({
      next: (response) => this.materials = response.data,
      error: () => this.catalogError = 'Premium materials are temporarily unavailable.'
    });
    this.api.bulletins().subscribe({
      next: (response) => this.bulletins = response.data,
      error: () => this.bulletinError = 'Daily bulletins are temporarily unavailable.'
    });
  }

  ngOnDestroy() { this.polling?.unsubscribe(); }

  get projectedBalance(): number | null {
    const { startingBalance, monthlyContribution, annualReturn, years } = this.calculator;
    if (![startingBalance, monthlyContribution, annualReturn, years].every(Number.isFinite) ||
      startingBalance < 0 || monthlyContribution < 0 || annualReturn < 0 || years < 1 || years > 60) {
      return null;
    }

    const months = years * 12;
    const monthlyRate = annualReturn / 1200;
    const growthFactor = (1 + monthlyRate) ** months;
    const contributionsValue = monthlyRate === 0
      ? monthlyContribution * months
      : monthlyContribution * ((growthFactor - 1) / monthlyRate);
    return startingBalance * growthFactor + contributionsValue;
  }

  openPurchase(material: PremiumMaterial) {
    this.selectedMaterial = material;
    this.purchaseId = '';
    this.downloadToken = '';
    this.purchaseMessage = '';
    this.purchase = { email: '', phone: '' };
  }

  closePurchase() {
    this.selectedMaterial = null;
    this.polling?.unsubscribe();
  }

  startPurchase() {
    if (!this.selectedMaterial) return;
    this.purchaseMessage = 'Sending a secure M-Pesa payment prompt…';
    this.api.startMaterialCheckout(this.selectedMaterial.id, this.purchase).subscribe({
      next: (response) => {
        this.purchaseId = response.purchaseId;
        this.purchaseMessage = response.message;
        this.pollForPayment();
      },
      error: (error) => this.purchaseMessage = error.error?.message || 'Could not start checkout. Please try again.'
    });
  }

  checkPaymentStatus() {
    if (!this.purchaseId) return;
    this.api.purchaseStatus(this.purchaseId, this.purchase.email).subscribe({
      next: (response) => {
        if (response.status === 'paid' && response.downloadToken) {
          this.downloadToken = response.downloadToken;
          this.purchaseMessage = `Payment received${response.receiptNumber ? ` (${response.receiptNumber})` : ''}. Your PDF is ready.`;
        } else if (response.status === 'failed') {
          this.purchaseMessage = 'Payment was not completed. You can try again.';
          this.purchaseId = '';
        } else {
          this.purchaseMessage = 'Payment is still pending. Approve the prompt on your phone, then check again.';
        }
      },
      error: () => this.purchaseMessage = 'Unable to check payment status. Please retry.'
    });
  }

  materialUrl(disposition: 'inline' | 'attachment') {
    if (!this.selectedMaterial || !this.downloadToken) return '';
    return this.api.materialFileUrl(this.selectedMaterial.id, this.downloadToken, disposition);
  }

  private pollForPayment() {
    this.polling?.unsubscribe();
    this.polling = interval(4000).pipe(
      take(30),
      concatMap(() => this.api.purchaseStatus(this.purchaseId, this.purchase.email)),
      filter((response) => response.status !== 'pending'),
      take(1),
    ).subscribe({
      next: (response) => {
        if (response.status === 'paid' && response.downloadToken) {
          this.downloadToken = response.downloadToken;
          this.purchaseMessage = `Payment received${response.receiptNumber ? ` (${response.receiptNumber})` : ''}. Your PDF is ready.`;
        } else {
          this.purchaseMessage = 'Payment was not completed. You can try again.';
          this.purchaseId = '';
        }
      },
      error: () => this.purchaseMessage = 'Payment status is temporarily unavailable. Use “Check payment status” to retry.'
    });
  }

  subscribe() {
    this.api.newsletter(this.email).subscribe({
      next: () => { alert(`Thank you for subscribing with ${this.email}! You'll receive our weekly insights and tips.`); this.email = ''; },
      error: () => alert('Unable to subscribe. Please try again.')
    });
  }
}
