import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, AuthorizedUser, BlogPost, PremiumMaterial } from '../../api';

@Component({
  imports: [RouterLink, FormsModule],
  selector: 'app-admin',
  templateUrl: './admin.html',
})
export class Admin implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('particleCanvas') canvas?: ElementRef<HTMLCanvasElement>;
  collapsed = false;
  active = 'Overview';
  navItems = [
    ['fa-chart-pie','Overview'], ['fa-chart-line','Markets'], ['fa-wallet','Portfolio'],
    ['fa-arrow-trend-up','Analytics'], ['fa-newspaper','Reports'], ['fa-file-pdf','Materials'],
    ['fa-pen-to-square','Daily Blog'], ['fa-users','Clients'], ['fa-gear','Settings']
  ];
  isAuthenticated = false;
  role: 'admin' | 'author' = 'author';
  staffName = '';
  adminCredentials = { email: '', password: '' };
  adminError = '';
  contentMessage = '';
  materials: PremiumMaterial[] = [];
  posts: BlogPost[] = [];
  selectedPdf: File | null = null;
  materialForm = { title: '', description: '', track: 'Personal Finance', priceKes: '' };
  blogForm = { title: '', track: 'Personal Finance', summary: '', body: '' };
  users: AuthorizedUser[] = [];
  userForm = { name: '', email: '', password: '' };
  private api: ApiService;
  private frame = 0;
  private resizeListener?: () => void;

  constructor(api: ApiService) {
    this.api = api;
  }

  ngOnInit() {
    this.api.adminSession().subscribe({
      next: (response) => { this.isAuthenticated = true; this.role = response.role || 'author'; this.staffName = response.name || ''; this.loadContent(); },
    });
  }

  ngAfterViewInit() {
    const canvas = this.canvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize = () => { canvas.width = canvas.offsetWidth * devicePixelRatio; canvas.height = canvas.offsetHeight * devicePixelRatio; };
    this.resizeListener = resize;
    resize();
    const particles = Array.from({ length: 42 }, () => ({ x:Math.random(), y:Math.random(), r:Math.random()*1.8+.4, v:Math.random()*.0008+.0002 }));
    const draw = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = 'rgba(53,203,181,.28)';
      particles.forEach(p => { p.y -= p.v; if(p.y < 0) p.y=1; ctx.beginPath(); ctx.arc(p.x*canvas.width,p.y*canvas.height,p.r*devicePixelRatio,0,Math.PI*2); ctx.fill(); });
      this.frame = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('resize', resize);
  }
  ngOnDestroy() { cancelAnimationFrame(this.frame); if (this.resizeListener) window.removeEventListener('resize', this.resizeListener); }

  loginAdmin() {
    this.adminError = '';
    this.api.adminLogin(this.adminCredentials).subscribe({
      next: (response) => { this.isAuthenticated = true; this.role = response.role; this.staffName = response.name; this.adminCredentials.password = ''; this.loadContent(); },
      error: (error) => this.adminError = error.error?.message || 'Admin sign-in failed. Check your credentials and server settings.',
    });
  }

  logoutAdmin() {
    this.api.adminLogout().subscribe({
      next: () => { this.isAuthenticated = false; this.active = 'Overview'; },
      error: () => this.adminError = 'Could not sign out. Please retry.',
    });
  }

  selectPdf(event: Event) {
    const input = event.target as HTMLInputElement;
    this.selectedPdf = input.files?.[0] ?? null;
  }

  publishMaterial() {
    if (!this.selectedPdf) { this.contentMessage = 'Select a PDF file first.'; return; }
    const data = new FormData();
    data.append('file', this.selectedPdf);
    data.append('title', this.materialForm.title);
    data.append('description', this.materialForm.description);
    data.append('track', this.materialForm.track);
    data.append('priceKes', this.materialForm.priceKes);
    this.contentMessage = 'Uploading PDF…';
    this.api.uploadAdminMaterial(data).subscribe({
      next: (response) => {
        this.materials = [response.data, ...this.materials];
        this.materialForm = { title: '', description: '', track: 'Personal Finance', priceKes: '' };
        this.selectedPdf = null;
        this.contentMessage = 'Premium PDF published.';
      },
      error: (error) => this.contentMessage = error.error?.message || 'Could not publish PDF.',
    });
  }

  removeMaterial(material: PremiumMaterial) {
    if (!confirm(`Delete "${material.title}" and its file?`)) return;
    this.api.deleteAdminMaterial(material.id).subscribe({
      next: () => { this.materials = this.materials.filter((entry) => entry.id !== material.id); this.contentMessage = 'Material deleted.'; },
      error: (error) => this.contentMessage = error.error?.message || 'Could not delete material.',
    });
  }

  publishPost() {
    this.contentMessage = 'Publishing article…';
    this.api.createAdminBlogPost(this.blogForm).subscribe({
      next: (response) => {
        this.posts = [response.data, ...this.posts];
        this.blogForm = { title: '', track: 'Personal Finance', summary: '', body: '' };
        this.contentMessage = 'Free financial-track article published.';
      },
      error: (error) => this.contentMessage = error.error?.message || 'Could not publish article.',
    });
  }

  removePost(post: BlogPost) {
    if (!confirm(`Delete "${post.title}"?`)) return;
    this.api.deleteAdminBlogPost(post.id).subscribe({
      next: () => { this.posts = this.posts.filter((entry) => entry.id !== post.id); this.contentMessage = 'Article deleted.'; },
      error: (error) => this.contentMessage = error.error?.message || 'Could not delete article.',
    });
  }

  addAuthorizedUser() {
    this.contentMessage = 'Authorizing staff member…';
    this.api.createAdminUser(this.userForm).subscribe({
      next: (response) => {
        this.users = [response.data, ...this.users];
        this.userForm = { name: '', email: '', password: '' };
        this.contentMessage = 'Authorized user added.';
      },
      error: (error) => this.contentMessage = error.error?.message || 'Could not add authorized user.',
    });
  }

  removeAuthorizedUser(user: AuthorizedUser) {
    if (!confirm(`Remove access for "${user.name}"?`)) return;
    this.api.deleteAdminUser(user.id).subscribe({
      next: () => { this.users = this.users.filter((entry) => entry.id !== user.id); this.contentMessage = 'Authorized user removed.'; },
      error: (error) => this.contentMessage = error.error?.message || 'Could not remove authorized user.',
    });
  }

  private loadContent() {
    this.api.adminMaterials().subscribe({
      next: (response) => this.materials = response.data,
      error: () => this.contentMessage = 'Could not load premium materials.',
    });
    this.api.adminBlogPosts().subscribe({
      next: (response) => this.posts = response.data,
      error: () => this.contentMessage = 'Could not load blog posts.',
    });
    if (this.role === 'admin') {
      this.api.adminUsers().subscribe({
        next: (response) => this.users = response.data,
        error: () => this.contentMessage = 'Could not load authorized users.',
      });
    }
  }
}
