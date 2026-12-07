import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { serviceCatalog } from './app/pages/services/service-data';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  mobileMenu = false;
  consultationModal = false;
  consultationLinksReady = false;
  services = serviceCatalog;
  readonly contactEmail = 'druscillah.kemunto@yahoo.com';
  consultation = { fullName: '', email: '', phone: '', date: '', type: 'Financial Assessment' };

  constructor(private router: Router) {}
  get isAdmin() { return this.router.url.startsWith('/admin'); }

  closeMenus() { this.mobileMenu = false; }
  openConsultation() {
    this.consultation = { fullName: '', email: '', phone: '', date: '', type: 'Financial Assessment' };
    this.consultationLinksReady = false;
    this.consultationModal = true;
    this.mobileMenu = false;
  }
  get consultationMessage() {
    return `Hello, I would like to talk to an expert. Name: ${this.consultation.fullName}; Email: ${this.consultation.email}; Phone: ${this.consultation.phone}; Preferred date: ${this.consultation.date}; Topic: ${this.consultation.type}.`;
  }
  get consultationEmailUrl() {
    const subject = encodeURIComponent('Talk to an Expert consultation');
    return `mailto:${this.contactEmail}?subject=${subject}&body=${encodeURIComponent(this.consultationMessage)}`;
  }
  get consultationWhatsAppUrl() {
    return `https://wa.me/254701029013?text=${encodeURIComponent(this.consultationMessage)}`;
  }
  openLogin() {
    this.mobileMenu = false;
    this.consultationModal = false;
    this.router.navigate(['/admin']);
  }

  submitConsultation() {
    this.consultationLinksReady = true;
  }
}
