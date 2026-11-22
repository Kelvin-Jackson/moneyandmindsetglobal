import { Routes } from '@angular/router';
import { Home } from './app/pages/home/home';
import { Services } from './app/pages/services/services';
import { About } from './app/pages/about/about';
import { Resources } from './app/pages/resources/resources';
import { Contact } from './app/pages/contact/contact';
import { Admin } from './app/pages/admin/admin';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'services', component: Services },
  { path: 'about', component: About },
  { path: 'resources', component: Resources },
  { path: 'contact', component: Contact },
  { path: 'admin', component: Admin },
  { path: '**', redirectTo: '' },
];
