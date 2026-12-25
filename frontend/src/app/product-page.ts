import { CurrencyPipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnimeViewer, animeJersey } from './anime-viewer';
import { Auth } from './auth';
import { ProductDetail, ProductPage as Page, teamName } from './models';
import { ProductCard } from './product-card';

@Component({
  selector: 'app-product-page',
  imports: [CurrencyPipe, RouterLink, ProductCard, AnimeViewer],
  template: `
    <p><a routerLink="/shop">Back to shop</a></p>
    @if (product.error()) {
      <p>Could not load this product.</p>
    } @else if (product.hasValue()) {
      <div class="detail">
        <div class="gallery">
          <div class="thumbs">
            @if (art()) {
              <button class="wide" [class.on]="in3d()" [attr.aria-pressed]="in3d()" (click)="flat.set(false)">3D view</button>
            }
            @for (i of product.value().images; track i.url; let n = $index) {
              <button [class.on]="!in3d() && shown() === n" [attr.aria-label]="'Picture ' + (n + 1)" (click)="shown.set(n); flat.set(true)"><img [src]="i.url" alt=""></button>
            }
          </div>
          <div class="panel main-shot">
            @if (in3d()) {
              <app-anime-viewer [art]="art()!" />
            } @else {
              <img [src]="product.value().images[shown()]?.url" [alt]="product.value().name">
            }
          </div>
        </div>

        <div class="buy">
          <section class="panel">
            <span class="muted">{{ team(product.value().team_code) }}</span>
            <h1>{{ product.value().name }}</h1>
            <p>{{ product.value().description }}</p>
            <p class="price big">{{ product.value().price_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</p>
            <span class="muted small">Inclusive of all taxes</span>
          </section>
          <section class="panel">
            <strong>Select size</strong>
            <div class="sizes">
              @for (v of product.value().variants; track v.id) {
                <button [class.on]="picked() === v.id" [attr.aria-pressed]="picked() === v.id" [disabled]="v.stock < 1" (click)="choose(v.id)">{{ v.size }}</button>
              }
            </div>
            @if (selected(); as v) {
              <span class="muted small">{{ v.stock < 5 ? 'Only ' + v.stock + ' left' : 'In stock' }}</span>
            }
            <button class="primary" (click)="add()">Add to cart</button>
            <p role="status">{{ message() }} @if (added()) { <a routerLink="/cart">View cart</a> }</p>
          </section>
        </div>
      </div>

      @if (related().length) {
        <h2 class="title">More from <span>{{ team(product.value().team_code) }}</span></h2>
        <div class="grid">
          @for (p of related(); track p.id) { <app-product-card [product]="p" /> }
        </div>
      }
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class ProductPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private auth = inject(Auth);
  id = input.required<string>();
  team = teamName;

  // Everything chosen on the page resets when the product changes
  shown = linkedSignal(() => { this.id(); return 0; });
  picked = linkedSignal(() => { this.id(); return ''; });
  message = linkedSignal(() => { this.id(); return ''; });
  added = linkedSignal(() => { this.id(); return false; });

  product = httpResource<ProductDetail>(() => `/api/v1/products/${this.id()}`);
  private sameTeam = httpResource<Page>(() => {
    const code = this.product.hasValue() ? this.product.value().team_code : null;
    return code ? { url: '/api/v1/products', params: { team: code, pageSize: 5 } } : undefined;
  });
  art = computed(() => this.product.hasValue() ? animeJersey(this.product.value().images[0]?.url) : null);
  flat = linkedSignal(() => { this.id(); return false; });
  in3d = computed(() => !!this.art() && !this.flat());
  related = computed(() => this.sameTeam.hasValue()
    ? this.sameTeam.value().items.filter(p => p.id !== this.id()).slice(0, 4) : []);
  selected = computed(() => this.product.hasValue()
    ? this.product.value().variants.find(v => v.id === this.picked()) : undefined);

  choose(id: string) {
    this.picked.set(id);
    this.message.set('');
    this.added.set(false);
  }

  add() {
    if (!this.picked()) {
      this.message.set('Select a size first.');
      return;
    }
    if (!this.auth.current()) {
      this.router.navigateByUrl('/login');
      return;
    }
    this.http.post('/api/v1/cart/items', { variantId: this.picked(), quantity: 1 }).subscribe({
      next: () => { this.message.set('Added to your cart.'); this.added.set(true); },
      error: () => this.message.set('Not enough stock, or the limit of 10 is reached.'),
    });
  }
}
