import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from './auth';

@Component({
  selector: 'app-login',
  template: `
    <h1>{{ isNew() ? 'Create account' : 'Log in' }}</h1>
    <form class="stack" (submit)="$event.preventDefault(); submit(email.value, password.value, name?.value)">
      @if (isNew()) {
        <input #n placeholder="Name" aria-label="Name" required (input)="name = n">
      }
      <input #email type="email" placeholder="Email" aria-label="Email" required>
      <input #password type="password" placeholder="Password (8+ characters)" aria-label="Password" required minlength="8">
      <button type="submit">{{ isNew() ? 'Create account' : 'Log in' }}</button>
    </form>
    <p role="alert">{{ message() }}</p>
    <button (click)="isNew.set(!isNew()); message.set('')">
      {{ isNew() ? 'I already have an account' : 'Create a new account' }}
    </button>
  `,
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);
  name?: HTMLInputElement;
  isNew = signal(false);
  message = signal('');

  submit(email: string, password: string, name?: string) {
    const body = this.isNew() ? { email, password, name } : { email, password };
    this.auth.submit(this.isNew() ? 'register' : 'login', body).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: e => this.message.set(
        e.status === 401 ? 'Wrong email or password.'
        : e.status === 409 ? 'That email is already registered.'
        : 'Could not continue. Check your details and try again.'),
    });
  }
}
