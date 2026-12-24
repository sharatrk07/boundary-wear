import { CurrencyPipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from './auth';
import { ProductDetail } from './models';

@Component({
  selector: 'app-product-page',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <a routerLink="/">Back to catalogue</a>
    @if (product.error()) {
      <p>Could not load this product.</p>
    } @else if (product.hasValue()) {
      @if (product.value().image_url) {
        <img class="hero" [src]="product.value().image_url" [alt]="product.value().name">
      }
      <h1>{{ product.value().name }}</h1>
      <p class="muted">{{ product.value().description }}</p>
      <h2>{{ product.value().price_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</h2>
      @for (v of product.value().variants; track v.id) {
        <p class="row">
          <span>{{ v.size }}, {{ v.colour }} ({{ v.stock < 1 ? 'sold out' : v.stock + ' in stock' }})</span>
          <button [disabled]="v.stock < 1" (click)="add(v.id)">Add to cart</button>
        </p>
      }
      <p role="status">{{ message() }}</p>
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
  message = signal('');
  product = httpResource<ProductDetail>(() => `/api/v1/products/${this.id()}`);

  add(variantId: string) {
    if (!this.auth.current()) {
      this.router.navigateByUrl('/login');
      return;
    }
    this.http.post('/api/v1/cart/items', { variantId, quantity: 1 }).subscribe({
      next: () => this.message.set('Added to your cart.'),
      error: () => this.message.set('Not enough stock, or the limit of 10 is reached.'),
    });
  }
}
