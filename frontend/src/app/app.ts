import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Auth } from './auth';
import { CATEGORY_LIST } from './models';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <div class="offer">Ten city squads and six anime teams. All original designs.</div>
    <header>
      <a class="logo" routerLink="/">BOUNDARY <span>WEAR</span></a>
      <nav aria-label="Categories">
        <a routerLink="/teams">Teams</a>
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
