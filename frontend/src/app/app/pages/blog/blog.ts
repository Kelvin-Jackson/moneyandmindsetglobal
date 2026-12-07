import { Component, OnInit } from '@angular/core';
import { ApiService, BlogPost, DailyBulletin } from '../../api';

@Component({
  selector: 'app-blog',
  templateUrl: './blog.html',
})
export class Blog implements OnInit {
  blogPosts: BlogPost[] = [];
  bulletins: DailyBulletin[] = [];
  selectedArticle: BlogPost | null = null;
  blogError = '';
  bulletinError = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.blogPosts().subscribe({
      next: (response) => this.blogPosts = response.data,
      error: () => this.blogError = 'Articles are temporarily unavailable.'
    });
    this.api.bulletins().subscribe({
      next: (response) => this.bulletins = response.data,
      error: () => this.bulletinError = 'Daily bulletins are temporarily unavailable.'
    });
  }
}
