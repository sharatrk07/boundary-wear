import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Auth } from './auth';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <header class="row">
      <a routerLink="/">Boundary Wear</a>
      <span class="spacer"></span>
      <a routerLink="/cart">Cart</a>
      <a routerLink="/orders">Orders</a>
      @if (auth.token()) {
        <button (click)="auth.save(null)">Log out</button>
      } @else {
        <a routerLink="/login">Log in</a>
      }
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  auth = inject(Auth);
}
