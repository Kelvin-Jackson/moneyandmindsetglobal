import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { serviceCatalog } from './service-data';

@Component({
  imports: [RouterLink],
  selector: 'app-services',
  styleUrl: './services.scss',
  templateUrl: './services.html',
})
export class Services {
  services = serviceCatalog;
}
