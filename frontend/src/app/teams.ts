import { CurrencyPipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import {
  Component, DestroyRef, Directive, ElementRef, afterRenderEffect, computed, effect, inject, input,
  linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from './auth';
import { Pose, STANDING, figure } from './figure';
import { LeagueTeam } from './league';

/** Writes SVG markup we generate ourselves; Angular's sanitiser would strip it from innerHTML. */
@Directive({ selector: '[appSvg]' })
export class SvgMarkup {
  readonly appSvg = input.required<string>();
  constructor() {
    const host = inject<ElementRef<Element>>(ElementRef);
    effect(() => (host.nativeElement.innerHTML = this.appSvg()));
  }
}

// Entrance timing in milliseconds, the same for every player.
const HOLD = 800, TURN = 1500, FOLD = 600, DONE = HOLD + TURN + FOLD;
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

@Component({
  selector: 'app-teams',
  imports: [CurrencyPipe, RouterLink],
  template: `
    @if (league.error()) {
      <p role="alert">Could not load the teams. Please try again.</p>
    } @else if (team(); as t) {
      <nav class="top" aria-label="T20 League teams">
        <a routerLink="/t20">← All teams</a>
        <span class="spacer"></span>
        <a [routerLink]="['/t20', neighbour(-1).code]">‹ {{ neighbour(-1).name }}</a>
        <a [routerLink]="['/t20', neighbour(1).code]">{{ neighbour(1).name }} ›</a>
      </nav>
      <section class="stage" [style.--c]="t.primary_colour" [style.--a]="t.accent_colour">
        <div class="word" aria-hidden="true">{{ (typed() || player().last_name).toUpperCase() }}</div>
        <div class="art" #art></div>
        <div class="info">
          <p class="kicker">{{ t.name }} · original squad</p>
          <h1>{{ typed() || player().first_name }}<br>{{ typed() ? '#' + number() : player().last_name }}</h1>
          <p class="role">{{ player().role }} · #{{ number() }}</p>
          <div class="row">
            <button type="button" [attr.aria-pressed]="back()" (click)="toggleBack()">⇄ See the back</button>
          </div>
          <div class="row">
            <input aria-label="Name on jersey" placeholder="Your name" maxlength="10" [value]="typed()"
                   (input)="setName($any($event.target))">
            <input class="num" aria-label="Number" inputmode="numeric" maxlength="2" [value]="number()"
                   (input)="setNumber($any($event.target))">
            <button type="button" (click)="replay()">↻ Replay entrance</button>
          </div>
          <div class="buy">
            <p class="price">{{ t.sizes[0]?.price_paise! / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}
              <small>Prints {{ printName() }} {{ number() }}</small></p>
            <div class="row" role="group" aria-label="Size">
              @for (s of t.sizes; track s.id) {
                <button type="button" [attr.aria-pressed]="size() === s.id" [disabled]="s.stock < 1" (click)="choose(s.id)">{{ s.size }}</button>
              }
            </div>
            <div class="row">
              <button type="button" class="add" (click)="addToCart()">Add to cart</button>
              <span role="status">{{ message() }} @if (added()) { <a routerLink="/cart">View cart →</a> }</span>
            </div>
          </div>
        </div>
      </section>
    } @else {
      <p>Loading teams…</p>
    }
  `,
  styles: `
    :host { display: block; }
    .top { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .top a { padding: 9px 16px; border-radius: 999px; background: #fff; border: 1px solid #d9dcea; font-weight: 700; box-shadow: 0 2px 6px #151a2d12; transition: transform .15s, box-shadow .15s; }
    .top a:hover { transform: translateY(-2px); box-shadow: 0 8px 16px #151a2d22; }
    .stage { position: relative; overflow: hidden; display: flex; flex-wrap: wrap; border-radius: 22px; color: #fff;
      background: radial-gradient(120% 90% at 30% 40%, color-mix(in srgb, var(--c) 55%, #14112a), #0f0c1f 75%); }
    .word { position: absolute; left: -10px; top: -10px; white-space: nowrap; color: transparent;
      -webkit-text-stroke: 2px #ffffff1f; font: 900 italic clamp(90px, 20vw, 220px)/1 Impact, sans-serif; }
    .art { flex: 1 1 360px; z-index: 1; min-height: 420px;
      background: linear-gradient(112deg, transparent 44%, var(--a) 44% 60%, transparent 60%); }
    .art ::ng-deep svg { display: block; width: 100%; max-height: 88vh; }
    .info { flex: 1 1 300px; z-index: 1; align-self: center; padding: 24px; }
    .kicker { letter-spacing: 3px; text-transform: uppercase; font-weight: 700; color: var(--a); }
    h1 { margin: 0; font: 900 italic clamp(40px, 6vw, 72px)/.95 Impact, sans-serif; text-transform: uppercase; overflow-wrap: anywhere; }
    .role { display: inline-block; background: var(--a); color: #1a1230; font-weight: 800; padding: 4px 12px; }
    .buy { margin-top: 18px; padding-top: 14px; border-top: 1px solid #ffffff30; }
    .price { margin: 0; font-size: 1.8rem; font-weight: 800; }
    .price small { display: block; font-size: .8rem; font-weight: 600; letter-spacing: 1px; color: var(--a); }
    .stage button:disabled { opacity: .35; }
    .stage button.add, .stage button.add:hover { background: var(--a); border-color: var(--a); color: #1a1230; padding: 13px 34px; }
    .buy [role=status] { align-self: center; }
    .buy [role=status] a { color: var(--a); font-weight: 700; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .stage button, .stage input { font: inherit; color: #fff; background: #ffffff17; border: 1px solid #ffffff45; border-radius: 999px; padding: 11px 18px; }
    .stage button { cursor: pointer; font-weight: 700; transition: transform .15s, background .2s, box-shadow .2s; }
    .stage button:hover { transform: translateY(-2px); background: #ffffff30; }
    .stage button:focus-visible, .stage input:focus-visible { outline: 3px solid var(--a); outline-offset: 2px; }
    .stage button[aria-pressed=true] { background: var(--a); border-color: var(--a); color: #1a1230; box-shadow: 0 6px 18px #0006; }
    .stage input { flex: 1; min-width: 120px; text-transform: uppercase; }
    .stage input.num { flex: none; min-width: 0; width: 70px; }
  `,
})
export class Teams {
  /** Team code from the route, for example /teams/tide. */
  readonly code = input<string>();
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly auth = inject(Auth);
  readonly league = httpResource<LeagueTeam[]>(() => '/api/v1/league');
  readonly teams = computed(() => (this.league.hasValue() ? this.league.value() : []));
  readonly team = computed(() => this.teams().find(t => t.code === this.code()) ?? this.teams()[0]);

  readonly player = computed(() => this.team()!.players[0]);
  readonly typed = linkedSignal({ source: () => this.player(), computation: () => '' });
  readonly number = linkedSignal(() => String(this.player().shirt_number));
  readonly back = linkedSignal({ source: () => this.player(), computation: () => false });

  readonly size = linkedSignal({ source: () => this.team()?.code, computation: () => '' });
  readonly added = linkedSignal({ source: () => this.player(), computation: () => false });
  readonly message = linkedSignal({ source: () => this.player(), computation: () => '' });
  /** What goes on the back: the buyer's own name, or the player's. */
  readonly printName = computed(() => (this.typed().trim() || this.player().first_name).toUpperCase().slice(0, 10));

  private readonly art = viewChild<ElementRef<HTMLElement>>('art');
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private started = 0;
  private lastFrame = '';
  private request = 0;

  constructor() {
    // A new player starts the entrance again.
    afterRenderEffect(() => {
      if (!this.art()) return;
      this.player();
      untracked(() => (this.started = performance.now()));
    });
    afterRenderEffect(() => {
      if (!this.art()) return;
      this.typed(); this.number(); this.back(); this.player();
      untracked(() => this.draw(true));
    });
    const loop = () => {
      this.draw(false);
      this.request = requestAnimationFrame(loop);
    };
    this.request = requestAnimationFrame(loop);
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.request));
  }

  /** The team before (-1) or after (1) this one, wrapping round. */
  neighbour(step: number) {
    const all = this.teams();
    return all[(all.indexOf(this.team()!) + step + all.length) % all.length];
  }

  setName(box: HTMLInputElement) {
    // Letters and spaces only: the value is written into SVG markup.
    box.value = box.value.replace(/[^\p{L} ]/gu, '');
    this.typed.set(box.value);
    this.showBack();
  }

  setNumber(box: HTMLInputElement) {
    box.value = box.value.replace(/\D/g, '');
    this.number.set(box.value);
    this.showBack();
  }

  choose(id: string) {
    this.size.set(id);
    this.message.set('');
  }

  addToCart() {
    this.added.set(false);
    if (!this.size() || !this.number()) {
      this.message.set(this.size() ? 'Enter a number.' : 'Select a size first.');
      return;
    }
    if (!this.auth.current()) {
      this.router.navigateByUrl('/login');
      return;
    }
    const item = { variantId: this.size(), quantity: 1, name: this.printName(), number: Number(this.number()) };
    this.http.post('/api/v1/cart/items', item).subscribe({
      next: () => {
        this.message.set('Added to your cart.');
        this.added.set(true);
      },
      error: () => this.message.set('Could not add it. Stock may be low, or the limit of 10 is reached.'),
    });
  }

  toggleBack() {
    this.started = -DONE;
    this.back.update(b => !b);
  }

  replay() {
    this.back.set(false);
    this.started = performance.now();
    this.draw(true);
  }

  private showBack() {
    this.started = -DONE;
    this.back.set(true);
  }

  private draw(force: boolean) {
    const host = this.art()?.nativeElement, team = this.team();
    if (!host || !team) return;
    const now = performance.now();
    const elapsed = this.still ? DONE : now - this.started;
    const done = elapsed >= DONE, blink = done && !this.back() && now % 4200 < 130;
    // Once he is standing still, only redraw when something visibly changes.
    const key = done ? `done ${blink}` : `${elapsed}`;
    if (!force && key === this.lastFrame) return;
    this.lastFrame = key;

    const player = this.player(), back = this.back();
    const u = Math.max(0, Math.min(1, (elapsed - HOLD) / TURN));
    const first = u < 0.5 ? Math.sin(u * 2 * Math.PI) : 0;
    const second = u >= 0.5 ? Math.sin((u - 0.5) * 2 * Math.PI) : 0;
    const near = back ? 1 : 0.86 + 0.14 * ease(u);
    const pose: Pose = {
      id: 'main',
      turn: back ? Math.PI : Math.PI * (1 - ease((u - 0.08) / 0.84)),
      fold: back ? 0 : ease((elapsed - HOLD - TURN) / FOLD),
      hipY: 428 - (first + second) * 5,
      lean: u > 0 && u < 1 ? 3 * (first - second) : 0,
      leftFootY: 808 - first * 58,
      rightFootY: 808 - second * 58,
      swing: (second - first) * 16,
      smile: done && !back,
      blink,
      name: this.printName(),
      num: this.number(),
    };
    host.innerHTML = `<svg viewBox="48 12 504 866" role="img" aria-label="${player.first_name} ${player.last_name}">` +
      `<g transform="translate(${300 * (1 - near)} ${854 * (1 - near)}) scale(${near})">${figure(player, team, pose)}</g></svg>`;
  }
}
