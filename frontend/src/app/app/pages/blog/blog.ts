import { Component, OnInit } from '@angular/core';
import { ApiService, BlogPost } from '../../api';

@Component({
  selector: 'app-blog',
  templateUrl: './blog.html',
})
export class Blog implements OnInit {
  blogPosts: BlogPost[] = [];
  selectedArticle: BlogPost | null = null;
  blogError = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.blogPosts().subscribe({
      next: (response) => this.blogPosts = response.data,
      error: () => this.blogError = 'Articles are temporarily unavailable.'
    });
  }
}
