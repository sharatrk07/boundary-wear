import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { CATEGORY_LIST, ProductPage, TEAM_LIST } from './models';
import { ProductCard } from './product-card';

const PRICES: Record<string, { label: string; params: Record<string, number> }> = {
  low: { label: 'Under ₹1,000', params: { maxPrice: 999 } },
  mid: { label: '₹1,000 to ₹2,000', params: { minPrice: 1000, maxPrice: 2000 } },
  high: { label: 'Above ₹2,000', params: { minPrice: 2001 } },
};

@Component({
  selector: 'app-catalogue',
  imports: [ProductCard],
  template: `
    <div class="row shop-head">
      <div class="spacer">
        <h1>{{ heading() }}</h1>
        @if (products.hasValue()) { <span class="muted">{{ products.value().total }} items</span> }
      </div>
      @for (p of prices; track p[0]) {
        <button [class.on]="price() === p[0]" [attr.aria-pressed]="price() === p[0]"
          (click)="set({ price: price() === p[0] ? null : p[0] })">{{ p[1].label }}</button>
      }
    </div>

    <div class="shop">
      <aside class="panel">
        <h2>Filter by</h2>
        <label>Sort
          <select #s (change)="set({ sort: s.value })">
            <option value="newest" [selected]="sort() !== 'cheapest'">Newest</option>
            <option value="cheapest" [selected]="sort() === 'cheapest'">Price: low to high</option>
          </select>
        </label>
        <fieldset>
          <legend>Category</legend>
          @for (c of categories; track c.code) {
            <label><input type="radio" name="category" [checked]="category() === c.code" (change)="set({ category: c.code })"> {{ c.name }}</label>
          }
        </fieldset>
        <fieldset>
          <legend>Team</legend>
          @for (t of teams; track t.code) {
            <label><input type="radio" name="team" [checked]="team() === t.code" (change)="set({ team: t.code })"> {{ t.name }}</label>
          }
        </fieldset>
        <fieldset>
          <legend>Size</legend>
          <div class="sizes">
            @for (z of sizes; track z) {
              <button [class.on]="size() === z" [attr.aria-pressed]="size() === z" (click)="set({ size: size() === z ? null : z })">{{ z }}</button>
            }
          </div>
        </fieldset>
        <button (click)="clear()">Clear all filters</button>
      </aside>

      <div>
        @if (products.error()) {
          <p>Could not load products. Is store-service running?</p>
        } @else if (products.hasValue()) {
          <div class="grid">
            @for (p of products.value().items; track p.id) {
              <app-product-card [product]="p" />
            } @empty {
              <p>No products match these filters.</p>
            }
          </div>
          @if (pages() > 1) {
            <p class="row pager">
              <button [disabled]="current() === 0" (click)="go(current() - 1)">Previous</button>
              <span>Page {{ current() + 1 }} of {{ pages() }}</span>
              <button [disabled]="current() + 1 >= pages()" (click)="go(current() + 1)">Next</button>
            </p>
          }
        } @else {
          <p>Loading...</p>
        }
      </div>
    </div>
  `,
})
export class Catalogue {
  private router = inject(Router);
  // All filters live in the URL, so links, refresh and the back button work
  category = input<string>();
  team = input<string>();
  size = input<string>();
  price = input<string>();
  sort = input<string>();
  q = input<string>();
  page = input<string>();

  readonly categories = CATEGORY_LIST;
  readonly teams = TEAM_LIST;
  readonly sizes = ['S', 'M', 'L', 'XL', 'XXL', 'SH', 'LH', 'ONE'];
  readonly prices = Object.entries(PRICES);
  readonly pageSize = 12;

  current = computed(() => Number(this.page()) || 0);
  heading = computed(() => this.q() ? `Results for "${this.q()}"`
    : [TEAM_LIST.find(t => t.code === this.team())?.name,
       CATEGORY_LIST.find(c => c.code === this.category())?.name].filter(Boolean).join(' ') || 'All products');

  products = httpResource<ProductPage>(() => {
    const params: Record<string, string | number> = { page: this.current(), pageSize: this.pageSize, ...PRICES[this.price() ?? '']?.params };
    for (const [key, value] of Object.entries({ category: this.category(), team: this.team(), size: this.size(), sort: this.sort(), q: this.q() })) {
      if (value) params[key] = value;
    }
    return { url: '/api/v1/products', params };
  });
  pages = computed(() => this.products.hasValue() ? Math.ceil(this.products.value().total / this.pageSize) : 0);

  set(change: Record<string, string | null>) {
    this.router.navigate([], { queryParams: { ...change, page: null }, queryParamsHandling: 'merge' });
  }
  go(page: number) {
    this.router.navigate([], { queryParams: { page }, queryParamsHandling: 'merge' });
  }
  clear() {
    this.router.navigate([], { queryParams: {} });
  }
}
