import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Service, serviceCatalog } from './service-data';

@Component({
  imports: [RouterLink],
  selector: 'app-service-detail',
  styleUrl: './services.scss',
  templateUrl: './service-detail.html',
})
export class ServiceDetail implements OnInit {
  service: Service | undefined;

  constructor(private route: ActivatedRoute, private router: Router) {}

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      const service = serviceCatalog.find((item) => item.slug === params.get('slug'));
      if (service) {
        this.service = service;
      } else {
        this.router.navigate(['/services']);
      }
    });
  }
}
