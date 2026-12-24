import { httpResource } from '@angular/common/http';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATEGORY_LIST, ProductPage, TEAM_LIST } from './models';
import { ProductCard } from './product-card';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductCard],
  template: `
    <section class="hero">
      <div>
        <p class="kicker">NEW SEASON</p>
        <h1>Six teams.<br>One pitch.</h1>
        <p>Cricket gear with original anime-style crests.</p>
        <a class="btn light" routerLink="/shop">Shop the collection</a>
      </div>
      <div class="hero-art">
        <img src="/art/shinobi-jacket.svg" alt="Shinobi track jacket">
        <img src="/art/kitsune-jersey.svg" alt="Kitsune home jersey">
        <img src="/art/oni-manga.svg" alt="Oni manga panel tee">
      </div>
    </section>

    <h2 class="title">Shop by <span>team</span></h2>
    <div class="tiles">
      @for (t of teams; track t.code) {
        <a class="tile" routerLink="/shop" [queryParams]="{ team: t.code }">
          <img [src]="'/art/' + t.code + '-jersey.svg'" alt="">{{ t.name }}
        </a>
      }
    </div>

    <h2 class="title">Shop by <span>category</span></h2>
    <div class="tiles">
      @for (c of categories; track c.code) {
        <a class="tile" routerLink="/shop" [queryParams]="{ category: c.code }">
          <img [src]="c.art" alt="">{{ c.name }}
        </a>
      }
    </div>

    <h2 class="title">New <span>arrivals</span></h2>
    @if (latest.hasValue()) {
      <div class="grid">
        @for (p of latest.value().items; track p.id) { <app-product-card [product]="p" /> }
      </div>
    } @else if (latest.error()) {
      <p>Could not load products. Is store-service running?</p>
    }
  `,
})
export class Home {
  teams = TEAM_LIST;
  categories = CATEGORY_LIST;
  latest = httpResource<ProductPage>(() => '/api/v1/products?pageSize=8');
}
