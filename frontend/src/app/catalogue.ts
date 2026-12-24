import { Component, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Option, ProductPage } from './models';

@Component({
  selector: 'app-catalogue',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <div class="filters">
      <input #q type="search" placeholder="Search" aria-label="Search" (input)="search.set(q.value)">
      <select #c aria-label="Category" (change)="category.set(c.value)">
        <option value="">All categories</option>
        @for (o of categories.value(); track o.code) { <option [value]="o.code">{{ o.name }}</option> }
      </select>
      <select #t aria-label="Team" (change)="team.set(t.value)">
        <option value="">All teams</option>
        @for (o of teams.value(); track o.code) { <option [value]="o.code">{{ o.name }}</option> }
      </select>
      <select #s aria-label="Sort" (change)="sort.set(s.value)">
        <option value="newest">Newest</option>
        <option value="cheapest">Cheapest</option>
      </select>
    </div>

    @if (products.error()) {
      <p>Could not load products. Is store-service running?</p>
    } @else if (products.hasValue()) {
      <p class="muted">{{ products.value().total }} products</p>
      <div class="grid">
        @for (p of products.value().items; track p.id) {
          <a class="card" [routerLink]="['/products', p.id]">
            <h3>{{ p.name }}</h3>
            <p>{{ p.price_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</p>
          </a>
        } @empty {
          <p>No products match these filters.</p>
        }
      </div>
    } @else {
      <p>Loading...</p>
    }
  `,
})
export class Catalogue {
  search = signal('');
  category = signal('');
  team = signal('');
  sort = signal('newest');

  categories = httpResource<Option[]>(() => '/api/v1/categories', { defaultValue: [] });
  teams = httpResource<Option[]>(() => '/api/v1/teams', { defaultValue: [] });
  products = httpResource<ProductPage>(() => ({
    url: '/api/v1/products',
    params: { q: this.search(), category: this.category(), team: this.team(), sort: this.sort() },
  }));
}
