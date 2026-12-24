import { Component, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ProductDetail } from './models';

@Component({
  selector: 'app-product-page',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <a routerLink="/">Back to catalogue</a>
    @if (product.error()) {
      <p>Could not load this product.</p>
    } @else if (product.hasValue()) {
      <h1>{{ product.value().name }}</h1>
      <p class="muted">{{ product.value().description }}</p>
      <h2>{{ product.value().price_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</h2>
      <ul>
        @for (v of product.value().variants; track v.id) {
          <li>{{ v.size }}, {{ v.colour }} ({{ v.stock }} in stock)</li>
        }
      </ul>
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class ProductPage {
  id = input.required<string>();
  product = httpResource<ProductDetail>(() => `/api/v1/products/${this.id()}`);
}
