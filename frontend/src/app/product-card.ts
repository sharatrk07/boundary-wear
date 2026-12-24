import { CurrencyPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product, teamName } from './models';

@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <a class="card" [routerLink]="['/products', product().id]">
      <img [src]="product().image_url" [alt]="product().name" loading="lazy">
      <span class="muted small">{{ team(product().team_code) }}</span>
      <strong>{{ product().name }}</strong>
      <span class="price">{{ product().price_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
    </a>
  `,
})
export class ProductCard {
  product = input.required<Product>();
  team = teamName;
}
