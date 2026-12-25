import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Order {
  id: number;
  status: string;
  total_paise: number;
  expires_at: string | null;
  items: { id: string; name: string; size: string; custom_name: string | null; custom_number: string | null; quantity: number; unit_price_paise: number }[];
}

@Component({
  selector: 'app-orders',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <h1>Your orders</h1>
    @if (orders.hasValue()) {
      @for (o of orders.value(); track o.id) {
        <p><a [routerLink]="['/orders', o.id]">Order {{ o.id }}</a>:
          {{ o.status }}, {{ o.total_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</p>
      } @empty {
        <p>No orders yet.</p>
      }
    } @else if (orders.error()) {
      <p>Log in to see your orders.</p>
    }
  `,
})
export class Orders {
  orders = httpResource<Order[]>(() => '/api/v1/orders');
}

@Component({
  selector: 'app-order-page',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <a routerLink="/orders">All orders</a>
    @if (order.hasValue()) {
      <h1>Order {{ order.value().id }}</h1>
      <p>Status: <strong>{{ order.value().status }}</strong></p>
      @for (i of order.value().items; track i.id) {
        <p>{{ i.quantity }} x {{ i.name }} ({{ i.size }}{{ i.custom_name ? ', ' + i.custom_name + ' ' + i.custom_number : '' }})</p>
      }
      <h2>{{ order.value().total_paise / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}</h2>
      @if (order.value().status === 'PENDING_PAYMENT') {
        <p>Items are held until {{ order.value().expires_at | date: 'shortTime' }}.</p>
        <button (click)="pay()">Pay (test, no real money)</button>
      }
      <p role="alert">{{ message() }}</p>
    } @else if (order.error()) {
      <p>Could not load this order.</p>
    }
  `,
})
export class OrderPage {
  private http = inject(HttpClient);
  id = input.required<string>();
  message = signal('');
  order = httpResource<Order>(() => `/api/v1/orders/${this.id()}`);

  pay() {
    this.http.post(`/api/v1/payments/stub/${this.id()}`, {}).subscribe({
      next: () => this.order.reload(),
      error: () => {
        this.message.set('Payment failed. The reservation may have expired.');
        this.order.reload();
      },
    });
  }
}
