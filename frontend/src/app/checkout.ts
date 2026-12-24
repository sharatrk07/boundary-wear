import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

interface Address { id: string; line1: string; city: string; pincode: string; }

@Component({
  selector: 'app-checkout',
  imports: [RouterLink],
  template: `
    <h1>Checkout</h1>
    <a routerLink="/cart">Back to cart</a>
    @if (addresses.hasValue()) {
      @for (a of addresses.value(); track a.id) {
        <p class="row">
          <span>{{ a.line1 }}, {{ a.city }} {{ a.pincode }}</span>
          <button [disabled]="busy()" (click)="place(a.id)">Deliver here</button>
        </p>
      }
    }
    <h2>New address</h2>
    <form class="stack" (submit)="$event.preventDefault(); save(line1.value, city.value, state.value, pin.value)">
      <input #line1 placeholder="Street address" aria-label="Street address" required>
      <input #city placeholder="City" aria-label="City" required>
      <input #state placeholder="State" aria-label="State" required>
      <input #pin placeholder="6-digit pincode" aria-label="Pincode" required pattern="[0-9]{6}">
      <button type="submit">Save address</button>
    </form>
    <p role="alert">{{ message() }}</p>
  `,
})
export class Checkout {
  private http = inject(HttpClient);
  private router = inject(Router);
  // One key per visit: a double click or retry cannot create a second order
  private key = crypto.randomUUID();
  busy = signal(false);
  message = signal('');
  addresses = httpResource<Address[]>(() => '/api/v1/addresses');

  save(line1: string, city: string, state: string, pincode: string) {
    this.http.post('/api/v1/addresses', { line1, city, state, pincode }).subscribe({
      next: () => this.addresses.reload(),
      error: () => this.message.set('Could not save. Check every field.'),
    });
  }

  place(addressId: string) {
    this.busy.set(true);
    this.http.post<{ id: number }>('/api/v1/checkout', { addressId }, { headers: { 'Idempotency-Key': this.key } }).subscribe({
      next: order => this.router.navigate(['/orders', order.id]),
      error: e => {
        this.busy.set(false);
        this.message.set(e.status === 409 ? 'Your cart is empty or an item is out of stock.' : 'Checkout failed. Try again.');
      },
    });
  }
}
