import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from './app/api';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  mobileMenu = false;
  consultationModal = false;
  consultation = { fullName: '', email: '', phone: '', date: '', type: 'Financial Assessment' };

  constructor(private api: ApiService, private router: Router) {}
  get isAdmin() { return this.router.url.startsWith('/admin'); }

  closeMenus() { this.mobileMenu = false; }
  openConsultation() { this.consultationModal = true; this.mobileMenu = false; }
  openLogin() {
    this.mobileMenu = false;
    this.consultationModal = false;
    this.router.navigate(['/admin']);
  }

  submitConsultation() {
    this.api.consultation(this.consultation).subscribe({
      next: () => { alert('Thank you! Your consultation request has been received.'); this.consultationModal = false; },
      error: () => alert('Unable to submit your request. Please try again.')
    });
  }
}
