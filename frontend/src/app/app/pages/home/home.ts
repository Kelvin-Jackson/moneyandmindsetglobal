import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../api';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-home',
  templateUrl: './home.html',
})
export class Home {
  assessment = { fullName: '', email: '', goal: '' };
  constructor(private api: ApiService) {}
  submitAssessment() {
    this.api.assessment(this.assessment).subscribe({
      next: () => { alert('Thank you for your assessment submission! We will contact you soon.'); this.assessment = { fullName: '', email: '', goal: '' }; },
      error: () => alert('Unable to submit your assessment.')
    });
  }
}
