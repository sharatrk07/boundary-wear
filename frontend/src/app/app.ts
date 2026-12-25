import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from './auth';
import { CATEGORY_LIST } from './models';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="offer">New: the T20 League, ten city teams. Original designs.</div>
    <header>
      <a class="logo" routerLink="/">BOUNDARY <span>WEAR</span></a>
      <a class="t20" routerLink="/t20" routerLinkActive="on">T20 League</a>
      <nav aria-label="Categories">
        @for (c of categories; track c.code) { <a routerLink="/shop" [queryParams]="{ category: c.code }">{{ c.name }}</a> }
      </nav>
      <form role="search" (submit)="$event.preventDefault(); search(q.value)">
        <input #q type="search" placeholder="Search jerseys, teams" aria-label="Search">
      </form>
      <a routerLink="/orders">Orders</a>
      <a routerLink="/cart">Cart</a>
      @if (auth.token()) {
        <button (click)="auth.save(null)">Log out</button>
      } @else {
        <a routerLink="/login">Log in</a>
      }
    </header>
    <main><router-outlet /></main>
    <footer>Boundary Wear is a learning project. Teams are fictional and no real money is taken.</footer>
  `,
})
export class App {
  auth = inject(Auth);
  private router = inject(Router);
  readonly categories = CATEGORY_LIST;

  search(q: string) {
    this.router.navigate(['/shop'], { queryParams: q.trim() ? { q: q.trim() } : {} });
  }
}
