import { httpResource } from '@angular/common/http';
import {
  Component, DestroyRef, Directive, ElementRef, afterRenderEffect, computed, effect, inject, input,
  linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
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
  imports: [RouterLink, SvgMarkup],
  template: `
    @if (league.error()) {
      <p role="alert">Could not load the teams. Please try again.</p>
    } @else if (team(); as t) {
      <nav class="tabs" aria-label="Teams">
        @for (x of teams(); track x.code) {
          <a [routerLink]="['/teams', x.code]" [class.on]="x.code === t.code">{{ x.name }}</a>
        }
      </nav>
      <section class="stage" [style.--c]="t.primary_colour" [style.--a]="t.accent_colour">
        <div class="word" aria-hidden="true">{{ (typed() || player().last_name).toUpperCase() }}</div>
        <div class="art" #art></div>
        <div class="info">
          <p class="kicker">{{ t.name }} · original squad</p>
          <h1>{{ typed() || player().first_name }}<br>{{ typed() ? '#' + number() : player().last_name }}</h1>
          <p class="role">{{ player().role }} · #{{ number() }}</p>
          <div class="row">
            <button type="button" [attr.aria-pressed]="!away()" (click)="away.set(false)">Home</button>
            <button type="button" [attr.aria-pressed]="away()" (click)="away.set(true)">Away</button>
            <button type="button" [attr.aria-pressed]="back()" (click)="toggleBack()">See the back</button>
          </div>
          <div class="row">
            <input aria-label="Name on jersey" placeholder="Your name" maxlength="10" [value]="typed()"
                   (input)="setName($any($event.target))">
            <input class="num" aria-label="Number" inputmode="numeric" maxlength="2" [value]="number()"
                   (input)="setNumber($any($event.target))">
            <button type="button" (click)="replay()">Replay entrance</button>
          </div>
        </div>
      </section>
      <div class="strip">
        @for (p of t.players; track p.first_name; let i = $index) {
          <button type="button" [attr.aria-pressed]="i === index()" (click)="index.set(i)">
            <svg viewBox="232 18 136 184" aria-hidden="true" [appSvg]="thumbs()[i]"></svg>{{ p.first_name }}
          </button>
        }
      </div>
    } @else {
      <p>Loading teams…</p>
    }
  `,
  styles: `
    :host { display: block; }
    .tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; }
    .tabs a { flex: none; padding: 8px 14px; border: 2px solid #d9dcea; border-radius: 10px; font-weight: 700; color: inherit; text-decoration: none; }
    .tabs a.on { border-color: #3346c8; background: #3346c8; color: #fff; }
    .stage { position: relative; overflow: hidden; display: flex; flex-wrap: wrap; border-radius: 22px; color: #fff;
      background: radial-gradient(120% 90% at 30% 40%, var(--c), #0f0c1f 75%); }
    .word { position: absolute; left: -10px; top: -10px; white-space: nowrap; color: transparent;
      -webkit-text-stroke: 2px #ffffff1f; font: 900 italic clamp(90px, 20vw, 220px)/1 Impact, sans-serif; }
    .art { flex: 1 1 360px; z-index: 1; min-height: 420px;
      background: linear-gradient(112deg, transparent 44%, var(--a) 44% 60%, transparent 60%); }
    .art ::ng-deep svg { display: block; width: 100%; max-height: 88vh; }
    .info { flex: 1 1 300px; z-index: 1; align-self: center; padding: 24px; }
    .kicker { letter-spacing: 3px; text-transform: uppercase; font-weight: 700; color: var(--a); }
    h1 { margin: 0; font: 900 italic clamp(40px, 6vw, 72px)/.95 Impact, sans-serif; text-transform: uppercase; overflow-wrap: anywhere; }
    .role { display: inline-block; background: var(--a); color: #1a1230; font-weight: 800; padding: 4px 12px; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .stage button, .stage input { font: inherit; color: #fff; background: #ffffff1a; border: 2px solid #ffffff40; border-radius: 10px; padding: 9px 12px; }
    .stage button { cursor: pointer; }
    .stage button[aria-pressed=true] { background: var(--a); border-color: var(--a); color: #1a1230; font-weight: 700; }
    .stage input { flex: 1; min-width: 120px; text-transform: uppercase; }
    .stage input.num { flex: none; min-width: 0; width: 70px; }
    .strip { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 12px; }
    .strip button { cursor: pointer; padding: 6px 2px; border: 2px solid #d9dcea; border-radius: 12px; background: #fff; font: inherit; }
    .strip button[aria-pressed=true] { border-color: #3346c8; background: #e8ebfb; font-weight: 700; }
    .strip svg { display: block; width: 100%; height: 86px; }
  `,
})
export class Teams {
  /** Team code from the route, for example /teams/tide. */
  readonly code = input<string>();
  readonly league = httpResource<LeagueTeam[]>(() => '/api/v1/league');
  readonly teams = computed(() => (this.league.hasValue() ? this.league.value() : []));
  readonly team = computed(() => this.teams().find(t => t.code === this.code()) ?? this.teams()[0]);

  readonly index = linkedSignal({ source: () => this.team()?.code, computation: () => 0 });
  readonly player = computed(() => this.team()!.players[this.index()]);
  readonly typed = linkedSignal({ source: () => this.player(), computation: () => '' });
  readonly number = linkedSignal(() => String(this.player().shirt_number));
  readonly back = linkedSignal({ source: () => this.player(), computation: () => false });
  readonly away = signal(false);

  readonly thumbs = computed(() => {
    const t = this.team()!;
    return t.players.map((p, i) => figure(p, t, { ...STANDING, id: `t${t.code}${i}` }));
  });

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
      this.typed(); this.number(); this.back(); this.away(); this.player();
      untracked(() => this.draw(true));
    });
    const loop = () => {
      this.draw(false);
      this.request = requestAnimationFrame(loop);
    };
    this.request = requestAnimationFrame(loop);
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.request));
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
      away: this.away(),
      name: (this.typed().trim() || player.first_name).toUpperCase(),
      num: this.number(),
    };
    host.innerHTML = `<svg viewBox="48 12 504 866" role="img" aria-label="${player.first_name} ${player.last_name}">` +
      `<g transform="translate(${300 * (1 - near)} ${854 * (1 - near)}) scale(${near})">${figure(player, team, pose)}</g></svg>`;
  }
}
