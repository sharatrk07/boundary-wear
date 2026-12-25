import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LeagueTeam } from './league';

@Component({
  selector: 'app-league',
  imports: [RouterLink],
  template: `
    <section class="banner">
      <p>Ten cities. Ten captains.</p>
      <h1>T20 <span>League</span></h1>
      <p>Pick your team, then put your name and number on the jersey.</p>
    </section>
    @if (league.error()) {
      <p role="alert">Could not load the teams. Please try again.</p>
    } @else {
      <ul class="cards">
        @for (team of teams(); track team.code; let i = $index) {
          <li [style.--c]="team.primary_colour" [style.--d]="team.dark_colour" [style.--s]="team.second_colour" [style.--a]="team.accent_colour"
              [style.animation-delay.ms]="i * 80">
            <a [routerLink]="['/t20', team.code]">
              <svg class="crest" viewBox="-42 -42 84 84" aria-hidden="true"><path [attr.d]="team.crest_path"/></svg>
              <img class="player" src="/players/{{ team.code }}.webp" alt="" width="400" height="460" loading="lazy">
              <span class="name">{{ team.name }}</span>
              <span class="go">Customise jersey →</span>
            </a>
          </li>
        } @empty {
          <li class="wait">Loading teams…</li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; }
    .banner { position: relative; overflow: hidden; text-align: center; color: #fff; border-radius: 24px; padding: 34px 20px;
      background: linear-gradient(120deg, #12102b, #3b1578, #8a1253, #12102b); background-size: 300% 300%; animation: drift 12s ease infinite; }
    .banner::after { content: ''; position: absolute; inset: 0; pointer-events: none;
      background: repeating-linear-gradient(115deg, transparent 0 60px, #ffffff0d 60px 90px); animation: slide 6s linear infinite; }
    .banner h1 { margin: 4px 0; font: 900 italic clamp(52px, 10vw, 112px)/1 var(--head); }
    .banner h1 span { color: #ffc24b; }
    .banner p { margin: 0; letter-spacing: 1px; font-weight: 600; }
    .cards { list-style: none; padding: 0; margin: 20px 0 0; display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
    .cards li { animation: rise .6s cubic-bezier(.2, .8, .2, 1) both; }
    .cards a { height: 100%; position: relative; display: flex; flex-direction: column; overflow: hidden; border-radius: 20px; color: #fff;
      background: linear-gradient(112deg, transparent 58%, var(--a) 58% 70%, transparent 70%), linear-gradient(180deg, var(--c) 40%, var(--s));
      transition: transform .25s, box-shadow .25s; }
    .cards a::after { content: ''; position: absolute; inset: 0; transform: translateX(-120%); pointer-events: none;
      background: linear-gradient(105deg, transparent 35%, #ffffff40 50%, transparent 65%); }
    .cards a:hover, .cards a:focus-visible { color: #fff; transform: translateY(-8px); box-shadow: 0 18px 34px #151a2d55; }
    .cards a:hover::after, .cards a:focus-visible::after { transform: translateX(120%); transition: transform .7s; }
    .crest { position: absolute; top: 12px; left: 12px; width: 46px; height: 46px; fill: var(--a); stroke: var(--d); stroke-width: 7; paint-order: stroke; stroke-linejoin: round; transition: transform .5s; }
    a:hover .crest { transform: rotate(360deg) scale(1.15); }
    .player { display: block; width: 100%; height: 260px; object-fit: cover; object-position: top; margin-top: 8px; transform-origin: 50% 100%; transition: transform .25s;
      animation: breathe 3.6s ease-in-out infinite; }
    a:hover .player { transform: scale(1.08); animation: none; }
    .name { position: relative; flex: 1; padding: 10px 14px 0; background: var(--d); font: 800 italic 1.6rem/1.1 var(--head); text-transform: uppercase; }
    .go { position: relative; margin-top: auto; padding: 2px 14px 14px; background: var(--d); color: var(--a); font-weight: 700; font-size: .85rem; }
    .wait { padding: 24px; }
    @keyframes rise { from { opacity: 0; transform: translateY(34px); } }
    @keyframes breathe { 50% { transform: translateY(-4px); } }
    @keyframes drift { 50% { background-position: 100% 50%; } }
    @keyframes slide { to { transform: translateX(104px); } }
    .banner::after { left: -120px; }
    @media (prefers-reduced-motion: reduce) { .banner, .banner::after, .cards li, .player, .crest, .cards a { animation: none; transition: none; } }
  `,
})
export class LeaguePage {
  readonly league = httpResource<LeagueTeam[]>(() => '/api/v1/league');
  readonly teams = computed(() => (this.league.hasValue() ? this.league.value() : []));
}
