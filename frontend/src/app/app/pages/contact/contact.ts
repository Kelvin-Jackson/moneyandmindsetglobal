import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../api';

@Component({
  imports: [FormsModule],
  selector: 'app-contact',
  styleUrl: './contact.scss',
  templateUrl: './contact.html',
})
export class Contact {
  form = { firstName:'', lastName:'', email:'', subject:'General Inquiry', message:'' };
  constructor(private api: ApiService) {}
  submit() {
    this.api.contact(this.form).subscribe({
      next: () => { alert('Thank you for your message! We will get back to you soon.'); this.form = { firstName:'', lastName:'', email:'', subject:'General Inquiry', message:'' }; },
      error: () => alert('Unable to send your message.')
    });
  }
}
