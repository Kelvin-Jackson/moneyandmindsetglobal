import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AdminPayment, AdminPaymentSummary, ApiService, AuthorizedUser, BlogPost, DailyBulletin, MarketInstrument, MarketQuote, MpesaSettingsInput, MpesaSettingsStatus, PortfolioPosition, PortfolioPositionInput, PremiumMaterial } from '../../api';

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
    ['fa-chart-pie', 'Overview'], ['fa-chart-line', 'Markets'], ['fa-wallet', 'Portfolio'],
    ['fa-arrow-trend-up', 'Analytics'], ['fa-newspaper', 'Reports'], ['fa-money-bill-transfer', 'Payments'], ['fa-file-pdf', 'Materials'],
    ['fa-pen-to-square', 'Articles'], ['fa-bullhorn', 'Daily Bulletins'], ['fa-users', 'Clients'], ['fa-gear', 'Settings']
  ];
  isAuthenticated = false;
  role: 'admin' | 'author' = 'author';
  staffName = '';
  adminCredentials = { email: '', password: '' };
  adminError = '';
  contentMessage = '';
  materials: PremiumMaterial[] = [];
  posts: BlogPost[] = [];
  bulletins: DailyBulletin[] = [];
  selectedPdf: File | null = null;
  materialForm = { title: '', description: '', track: 'Personal Finance', priceKes: '' };
  blogForm = { title: '', track: 'Personal Finance', summary: '', body: '' };
  bulletinForm = { title: '', summary: '', body: '' };
  users: AuthorizedUser[] = [];
  userForm = { name: '', email: '', password: '' };
  marketQuotes: MarketQuote[] = [];
  marketInstruments: MarketInstrument[] = [];
  marketUnavailable: string[] = [];
  marketFetchedAt = '';
  marketLoading = false;
  marketStale = false;
  marketError = '';
  portfolio: PortfolioPosition[] = [];
  portfolioError = '';
  portfolioMessage = '';
  holdingForm: PortfolioPositionInput & { id: string } = {
    id: '', name: '', symbol: 'SPY', assetClass: 'Equity', units: 1, costBasisKes: 1,
  };
  payments: AdminPayment[] = [];
  paymentSummary: AdminPaymentSummary = { total: 0, paid: 0, pending: 0, failed: 0, revenueKes: 0 };
  mpesaCheckoutConfigured = false;
  paymentsLoading = false;
  paymentsError = '';
  mpesaSettings: MpesaSettingsStatus = {
    configured: false, encryptionAvailable: false, savedInPortal: false, decryptable: true, environment: 'sandbox', callbackUrl: '',
  };
  mpesaSettingsForm: MpesaSettingsInput = {
    consumerKey: '', consumerSecret: '', shortcode: '', passkey: '', callbackUrl: '', environment: 'sandbox',
  };
  mpesaSettingsMessage = '';
  mpesaSettingsError = '';
  mpesaSettingsSaving = false;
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
    const particles = Array.from({ length: 42 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .4, v: Math.random() * .0008 + .0002 }));
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(53,203,181,.28)';
      particles.forEach(p => { p.y -= p.v; if (p.y < 0) p.y = 1; ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r * devicePixelRatio, 0, Math.PI * 2); ctx.fill(); });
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
      error: (error) => {
        this.adminError = error.status === 0
          ? 'Cannot reach the staff sign-in service. Check that the API is running and try again.'
          : error.error?.message || 'Staff sign-in failed. Check your email and password.';
      },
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

  publishBulletin() {
    this.contentMessage = 'Publishing daily bulletin…';
    this.api.createAdminBulletin(this.bulletinForm).subscribe({
      next: (response) => {
        this.bulletins = [response.data, ...this.bulletins];
        this.bulletinForm = { title: '', summary: '', body: '' };
        this.contentMessage = 'Daily bulletin published.';
      },
      error: (error) => this.contentMessage = error.error?.message || 'Could not publish bulletin.',
    });
  }

  removeBulletin(bulletin: DailyBulletin) {
    if (!confirm(`Delete "${bulletin.title}"?`)) return;
    this.api.deleteAdminBulletin(bulletin.id).subscribe({
      next: () => { this.bulletins = this.bulletins.filter((entry) => entry.id !== bulletin.id); this.contentMessage = 'Bulletin deleted.'; },
      error: (error) => this.contentMessage = error.error?.message || 'Could not delete bulletin.',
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

  portfolioInstrumentChanged() {
    const instrument = this.marketInstruments.find((entry) => entry.symbol === this.holdingForm.symbol);
    if (instrument && instrument.portfolioEligible) this.holdingForm.assetClass = instrument.category as PortfolioPositionInput['assetClass'];
  }

  savePortfolioPosition() {
    const { id, ...data } = this.holdingForm;
    this.portfolioMessage = id ? 'Updating holding…' : 'Adding holding…';
    const request = id ? this.api.updatePortfolioPosition(id, data) : this.api.createPortfolioPosition(data);
    request.subscribe({
      next: (response) => {
        this.portfolio = id
          ? this.portfolio.map((position) => position.id === id ? response.data : position)
          : [response.data, ...this.portfolio];
        this.clearHoldingForm();
        this.portfolioMessage = id ? 'Holding updated.' : 'Holding added.';
      },
      error: (error) => this.portfolioMessage = error.error?.message || 'Could not save this holding.',
    });
  }

  editPortfolioPosition(position: PortfolioPosition) {
    this.holdingForm = {
      id: position.id,
      name: position.name,
      symbol: position.symbol,
      assetClass: position.assetClass,
      units: position.units,
      costBasisKes: position.costBasisKes,
    };
    this.portfolioMessage = '';
  }

  deletePortfolioPosition(position: PortfolioPosition) {
    if (!confirm(`Remove ${position.name} from the portfolio?`)) return;
    this.api.deletePortfolioPosition(position.id).subscribe({
      next: () => {
        this.portfolio = this.portfolio.filter((entry) => entry.id !== position.id);
        this.portfolioMessage = 'Holding removed.';
      },
      error: (error) => this.portfolioMessage = error.error?.message || 'Could not remove this holding.',
    });
  }

  clearHoldingForm() {
    this.holdingForm = { id: '', name: '', symbol: 'SPY', assetClass: 'Equity', units: 1, costBasisKes: 1 };
  }

  refreshMarkets() {
    this.marketLoading = true;
    this.marketError = '';
    this.api.adminMarkets().subscribe({
      next: (response) => {
        this.marketQuotes = response.data;
        this.marketUnavailable = response.unavailable;
        this.marketInstruments = response.instruments;
        this.marketFetchedAt = response.fetchedAt;
        this.marketStale = response.stale;
        this.portfolioInstrumentChanged();
        this.marketLoading = false;
      },
      error: (error) => {
        this.marketError = error.error?.message || 'Market quotes are unavailable. Try again shortly.';
        this.marketLoading = false;
      },
    });
  }

  refreshPayments() {
    if (this.role !== 'admin') return;
    this.paymentsLoading = true;
    this.paymentsError = '';
    this.api.adminPayments().subscribe({
      next: (response) => {
        this.payments = response.data;
        this.paymentSummary = response.summary;
        this.mpesaCheckoutConfigured = response.checkoutConfigured;
        this.paymentsLoading = false;
      },
      error: (error) => {
        this.paymentsError = error.error?.message || 'Could not load M-Pesa payment records.';
        this.paymentsLoading = false;
      },
    });
  }

  loadMpesaSettings() {
    this.api.adminMpesaSettings().subscribe({
      next: (response) => {
        this.mpesaSettings = response.data;
        this.mpesaSettingsForm.environment = response.data.environment;
        this.mpesaSettingsForm.callbackUrl = response.data.callbackUrl;
      },
      error: (error) => this.mpesaSettingsError = error.error?.message || 'Could not load M-Pesa settings status.',
    });
  }

  saveMpesaSettings() {
    if (this.mpesaSettingsForm.environment === 'production' &&
      !confirm('Production credentials can initiate real charges to customers. Continue?')) return;
    this.mpesaSettingsSaving = true;
    this.mpesaSettingsError = '';
    this.mpesaSettingsMessage = '';
    this.api.saveAdminMpesaSettings(this.mpesaSettingsForm).subscribe({
      next: (response) => {
        this.mpesaSettings = response.data;
        this.mpesaSettingsForm = {
          consumerKey: '',
          consumerSecret: '',
          shortcode: '',
          passkey: '',
          callbackUrl: response.data.callbackUrl,
          environment: response.data.environment,
        };
        this.mpesaCheckoutConfigured = response.data.configured;
        this.mpesaSettingsMessage = 'M-Pesa settings saved encrypted. Secret fields were cleared.';
        this.mpesaSettingsSaving = false;
      },
      error: (error) => {
        this.mpesaSettingsError = error.error?.message || 'Could not save M-Pesa settings.';
        this.mpesaSettingsSaving = false;
      },
    });
  }

  exportPortfolioCsv() {
    const rows = [
      ['Name', 'Symbol', 'Asset class', 'Units', 'Cost basis (KES)', 'Market value (KES)', 'Unrealized return (KES)'],
      ...this.portfolio.map((position) => {
        const value = this.positionValueKes(position);
        return [position.name, position.symbol, position.assetClass, position.units, position.costBasisKes, value ?? '', value === null ? '' : value - position.costBasisKes];
      }),
    ];
    this.downloadCsv('portfolio-report.csv', rows);
  }

  exportPaymentsCsv() {
    if (this.role !== 'admin') return;
    const rows = [
      ['Created at', 'Material', 'Amount (KES)', 'Status', 'M-Pesa receipt'],
      ...this.payments.map((payment) => [payment.createdAt, payment.materialTitle, payment.amountKes, payment.status, payment.receiptNumber || '']),
    ];
    this.downloadCsv('mpesa-payments-report.csv', rows);
  }

  exportContentCsv() {
    const rows = [
      ['Type', 'Title', 'Track', 'Published at'],
      ...this.materials.map((material) => ['PDF material', material.title, material.track, material.createdAt]),
      ...this.posts.map((post) => ['Article', post.title, post.track, post.publishedAt]),
      ...this.bulletins.map((bulletin) => ['Daily bulletin', bulletin.title, '', bulletin.publishedAt]),
    ];
    this.downloadCsv('content-inventory.csv', rows);
  }

  quoteFor(symbol: string) {
    return this.marketQuotes.find((quote) => quote.symbol === symbol);
  }

  positionValueKes(position: PortfolioPosition): number | null {
    const quote = this.quoteFor(position.symbol);
    const conversion = quote?.currency === 'KES' ? 1 : this.quoteFor('USDKES=X')?.price;
    if (!quote || !conversion) return null;
    return quote.price * position.units * conversion;
  }

  get portfolioMarketValueKes() {
    return this.portfolio.reduce((total, position) => total + (this.positionValueKes(position) ?? 0), 0);
  }

  get portfolioCostBasisKes() {
    return this.portfolio.reduce((total, position) => total + position.costBasisKes, 0);
  }

  get portfolioReturnKes() {
    return this.portfolioMarketValueKes - this.portfolioCostBasisKes;
  }

  get portfolioReturnPercent() {
    return this.portfolioCostBasisKes ? (this.portfolioReturnKes / this.portfolioCostBasisKes) * 100 : 0;
  }

  get allocationRows() {
    const values = new Map<string, number>();
    for (const position of this.portfolio) {
      values.set(position.assetClass, (values.get(position.assetClass) ?? 0) + (this.positionValueKes(position) ?? 0));
    }
    const total = [...values.values()].reduce((sum, value) => sum + value, 0);
    return [...values.entries()].map(([name, value]) => ({ name, value, share: total ? (value / total) * 100 : 0 }));
  }

  formatKes(value: number) {
    return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(value);
  }

  formatQuote(quote: MarketQuote) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: quote.currency, maximumFractionDigits: quote.currency === 'KES' ? 2 : 2 }).format(quote.price);
  }

  formatPercent(value: number) {
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
  }

  private loadContent() {
    this.refreshMarkets();
    this.api.adminPortfolio().subscribe({
      next: (response) => this.portfolio = response.data,
      error: () => this.portfolioError = 'Could not load portfolio holdings.',
    });
    this.api.adminMaterials().subscribe({
      next: (response) => this.materials = response.data,
      error: () => this.contentMessage = 'Could not load premium materials.',
    });
    this.api.adminBlogPosts().subscribe({
      next: (response) => this.posts = response.data,
      error: () => this.contentMessage = 'Could not load blog posts.',
    });
    this.api.adminBulletins().subscribe({
      next: (response) => this.bulletins = response.data,
      error: () => this.contentMessage = 'Could not load daily bulletins.',
    });
    if (this.role === 'admin') {
      this.loadMpesaSettings();
      this.api.adminUsers().subscribe({
        next: (response) => this.users = response.data,
        error: () => this.contentMessage = 'Could not load authorized users.',
      });
      this.refreshPayments();
    }
  }

  private downloadCsv(filename: string, rows: Array<Array<string | number>>) {
    const content = rows.map((row) => row.map((value) => {
      const text = String(value);
      const safe = typeof value === 'string' && /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
