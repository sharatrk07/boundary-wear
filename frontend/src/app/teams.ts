import { CurrencyPipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import {
  Component, DestroyRef, ElementRef, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from './auth';
import { LeagueTeam } from './league';
import type { createStage } from './player3d/stage';

type Stage = ReturnType<typeof createStage>;
const VIEWS = ['front', 'back', 'face'] as const;
type View = (typeof VIEWS)[number];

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
      <section class="custom" [style.--c]="t.primary_colour" [style.--s]="t.second_colour" [style.--a]="t.accent_colour">
        <header>
          <h1>{{ t.name }}</h1>
          <span>{{ player().role }} · {{ player().first_name }} {{ player().last_name }}</span>
        </header>
        <div class="stage">
          <div #host class="canvas"></div>
          @if (state() !== 'ready') {
            <img src="/players/{{ t.code }}.webp" alt="{{ player().first_name }} {{ player().last_name }}">
            <p role="status">{{ state() === 'loading' ? 'Loading the 3D player…' : '3D is not available in this browser.' }}</p>
          } @else {
            <button type="button" class="turn left" aria-label="Turn left" (click)="turn(-1)">‹</button>
            <button type="button" class="turn right" aria-label="Turn right" (click)="turn(1)">›</button>
          }
        </div>
        <aside>
          <div class="panel">
            <h2>Name and number</h2>
            <div class="row">
              <input aria-label="Name on jersey" placeholder="Your name" maxlength="10" [value]="typed()"
                     (input)="setName($any($event.target))" (focus)="show('back')">
              <input class="num" aria-label="Number" inputmode="numeric" maxlength="2" [value]="number()"
                     (input)="setNumber($any($event.target))" (focus)="show('back')">
            </div>
          </div>
          <div class="panel">
            <h2>View</h2>
            <div class="row">
              @for (v of views; track v) {
                <button type="button" [attr.aria-pressed]="view() === v" (click)="show(v)">{{ v }}</button>
              }
              <button type="button" (click)="replay()">↻ Replay</button>
            </div>
          </div>
          <div class="panel">
            <h2>Size</h2>
            <div class="row" role="group" aria-label="Size">
              @for (s of t.sizes; track s.id) {
                <button type="button" [attr.aria-pressed]="size() === s.id" [disabled]="s.stock < 1" (click)="choose(s.id)">{{ s.size }}</button>
              }
            </div>
            <p class="price">{{ t.sizes[0]?.price_paise! / 100 | currency: 'INR' : 'symbol' : '1.0-0' }}
              <small>Prints {{ printName() }} {{ number() }}</small></p>
            <button type="button" class="add" (click)="addToCart()">Add to cart</button>
            <p role="status">{{ message() }} @if (added()) { <a routerLink="/cart">View cart →</a> }</p>
          </div>
        </aside>
      </section>
    } @else {
      <p>Loading teams…</p>
    }
  `,
  styleUrl: './teams.css',
})
export class Teams {
  /** Team code from the route, for example /t20/tide. */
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
  readonly size = linkedSignal({ source: () => this.team()?.code, computation: () => '' });
  readonly added = linkedSignal({ source: () => this.player(), computation: () => false });
  readonly message = linkedSignal({ source: () => this.player(), computation: () => '' });
  /** What goes on the back: the buyer's own name, or the player's. */
  readonly printName = computed(() => (this.typed().trim() || this.player().first_name).toUpperCase().slice(0, 10));

  readonly views = VIEWS;
  readonly view = linkedSignal({ source: () => this.team()?.code, computation: (): View => 'front' });
  readonly state = signal<'loading' | 'ready' | 'unavailable'>('loading');

  private readonly host = viewChild<ElementRef<HTMLElement>>('host');
  private stage?: Stage;
  /** Goes up with each team, so a slow download cannot replace a newer one. */
  private wanted = 0;

  constructor() {
    effect(() => {
      const host = this.host()?.nativeElement, team = this.team();
      if (host && team) untracked(() => void this.load(host, team));
    });
    effect(() => {
      // nothing to print until a player is on screen
      if (this.state() === 'ready') this.stage!.print(this.printName(), this.number());
    });
    inject(DestroyRef).onDestroy(() => {
      this.wanted++;
      this.stage?.dispose();
    });
  }

  /** The team before (-1) or after (1) this one, wrapping round. */
  neighbour(step: number) {
    const all = this.teams();
    return all[(all.indexOf(this.team()!) + step + all.length) % all.length];
  }

  setName(box: HTMLInputElement) {
    box.value = box.value.replace(/[^\p{L} ]/gu, '');
    this.typed.set(box.value);
  }

  setNumber(box: HTMLInputElement) {
    box.value = box.value.replace(/\D/g, '');
    this.number.set(box.value);
  }

  show(view: View) {
    this.view.set(view);
    this.stage?.closeUp(view === 'face');
    if (view === 'back') this.stage?.showBack();
    else this.stage?.showFront();
  }

  turn(direction: number) {
    this.stage?.turnBy((direction * Math.PI) / 4);
  }

  replay() {
    this.show('front');
    this.stage?.replay();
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

  private async load(host: HTMLElement, team: LeagueTeam) {
    const mine = ++this.wanted;
    this.stage?.dispose();
    this.stage = undefined;
    host.replaceChildren();
    this.state.set('loading');
    try {
      const get = async (file: string) => {
        const response = await fetch(`/players/${file}`);
        if (!response.ok) throw new Error(file);
        return response;
      };
      // three.js is only downloaded when someone opens a player
      const [{ createStage }, meta, data] = await Promise.all([
        import('./player3d/stage'),
        get(`${team.code}.json`).then(r => r.json()),
        get(`${team.code}.bin`).then(r => r.arrayBuffer()),
      ]);
      if (mine !== this.wanted) return;
      const player = team.players[0];
      const canvas = host.appendChild(document.createElement('canvas'));
      canvas.setAttribute('aria-label', '3D player. Drag to turn him.');
      canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';
      this.stage = createStage(canvas, meta, data, {
        primary: team.primary_colour, second: team.second_colour, dark: team.dark_colour, trim: team.trim_colour,
        sleeve: team.sleeve_colour, collar: team.collar_colour, ink: team.ink_colour, accent: team.accent_colour,
        skin: player.skin_colour, hair: player.hair_colour, eye: player.eye_colour,
        // the jersey carries the city: everything before the team's nickname
        shortName: team.name.slice(0, team.name.lastIndexOf(' ')).toUpperCase(), crestPath: team.crest_path,
      });
      this.state.set('ready');
    } catch {
      if (mine === this.wanted) this.state.set('unavailable');
    }
  }
}
