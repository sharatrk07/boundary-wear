// A drawn-style 3D character wearing the jersey on the product page. Drag to turn him.
import { Component, DestroyRef, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import type { createStage } from './player3d/stage';

type Stage = ReturnType<typeof createStage>;

// One character per anime team: the body he is built on, his haircut and his colours.
const CAST = {
  kitsune: { body: 'tide', hair: 'quiff', hairColour: '#b4521a', eye: '#b86a12', skin: '#eab48c' },
  ronin: { body: 'blaze', hair: 'slick', hairColour: '#5c1d1d', eye: '#5a2a10', skin: '#dca078' },
  shinobi: { body: 'cobras', hair: 'sidepart', hairColour: '#1c2a4a', eye: '#1c6f8c', skin: '#e6ae86' },
  mecha: { body: 'falcons', hair: 'crop', hairColour: '#9aa3b4', eye: '#3f7d12', skin: '#e2a980' },
  oni: { body: 'lancers', hair: 'lowquiff', hairColour: '#2b1014', eye: '#8c1a1a', skin: '#d29670' },
  sakura: { body: 'comets', hair: 'partright', hairColour: '#a8456c', eye: '#8c3b6a', skin: '#efbd98' },
} as const;

/** The team and edition behind a jersey picture, or null when there is no character for it. */
export function animeJersey(url: string | undefined) {
  const found = /^\/art\/(kitsune|ronin|shinobi|mecha|oni|sakura)-(jersey|away|night|comic)\.svg$/.exec(url ?? '');
  return found ? { team: found[1] as keyof typeof CAST, edition: found[2], front: url!,
    back: url!.replace('.svg', '-back.svg') } : null;
}

const TEAM = { // main colour, deep shade, accent
  kitsune: ['#FF7A1A', '#C9480A', '#2B1B55'], ronin: ['#B91C1C', '#6E0F12', '#F2C14E'],
  shinobi: ['#1A1D29', '#07080D', '#22D3EE'], mecha: ['#CBD2DC', '#8F9AAB', '#5E9E0C'],
  oni: ['#D62828', '#8A0F16', '#141414'], sakura: ['#F472B6', '#C2377F', '#FFFFFF'],
} as const;

@Component({
  selector: 'app-anime-viewer',
  template: `
    <div #host class="stage"></div>
    @if (state() !== 'ready') {
      <p class="muted" role="status">{{ state() === 'loading' ? 'Loading the 3D character...' : 'The 3D view could not load. Use the picture instead.' }}</p>
    } @else {
      <div class="row">
        <button (click)="turn(false)">Front</button>
        <button (click)="turn(true)">Back</button>
        <button [attr.aria-pressed]="face()" (click)="zoom()">Face</button>
        <button (click)="replay()">Replay</button>
      </div>
    }
  `,
  styles: `
    :host { display:block; }
    .stage { width:100%; aspect-ratio:4 / 5; border-radius:12px; overflow:hidden; background:radial-gradient(circle at 50% 30%, #6a55c8, #1b1a3c 75%); }
    .row { justify-content:center; margin-top:10px; }
  `,
})
export class AnimeViewer {
  art = input.required<NonNullable<ReturnType<typeof animeJersey>>>();
  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  state = signal<'loading' | 'ready' | 'unavailable'>('loading');
  face = signal(false);
  stage?: Stage;
  private wanted = 0;

  constructor() {
    effect(() => this.load(this.host().nativeElement, this.art()));
    inject(DestroyRef).onDestroy(() => {
      this.wanted++;
      this.stage?.dispose();
    });
  }

  turn(back: boolean) {
    this.face.set(false);
    this.stage?.closeUp(false);
    if (back) this.stage?.showBack();
    else this.stage?.showFront();
  }

  zoom() {
    this.face.set(!this.face());
    if (this.face()) this.stage?.showFront();
    this.stage?.closeUp(this.face());
  }

  replay() {
    this.face.set(false);
    this.stage?.closeUp(false);
    this.stage?.replay();
  }

  private async load(host: HTMLElement, art: NonNullable<ReturnType<typeof animeJersey>>) {
    const mine = ++this.wanted;
    this.stage?.dispose();
    this.stage = undefined;
    host.replaceChildren();
    this.state.set('loading');
    this.face.set(false);
    try {
      const cast = CAST[art.team];
      const get = async (file: string) => {
        const response = await fetch(`/players/${file}`);
        if (!response.ok) throw new Error(file);
        return response;
      };
      const picture = async (url: string) => {
        const image = new Image(400, 400);
        image.src = url;
        await image.decode();
        return image;
      };
      const [{ createStage }, meta, data, front, back] = await Promise.all([
        import('./player3d/stage'),
        get(`${cast.body}.json`).then(r => r.json()),
        get(`${cast.body}.bin`).then(r => r.arrayBuffer()),
        picture(art.front),
        picture(art.back),
      ]);
      if (mine !== this.wanted) return;
      const [main, deep, accent] = TEAM[art.team];
      const body = art.edition === 'away' ? '#F7F7FB' : art.edition === 'night' ? '#161A2E' : main;
      const ink = art.edition === 'away' ? (art.team === 'mecha' ? '#5E9E0C' : main)
        : art.edition === 'night' ? (art.team === 'shinobi' || art.team === 'ronin' ? accent : main) : accent;
      const canvas = host.appendChild(document.createElement('canvas'));
      canvas.setAttribute('aria-label', '3D character wearing this jersey. Drag to turn him.');
      canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';
      this.stage = createStage(canvas, meta, data, {
        primary: body, second: body, dark: '#1d2036', trim: ink, sleeve: body, collar: ink,
        ink, accent: art.team === 'shinobi' ? accent : main, skin: cast.skin, hair: cast.hairColour, eye: cast.eye,
        shortName: '', crestPath: '', anime: { hair: cast.hair, front, back },
      });
      this.stage.print('', '');
      this.state.set('ready');
    } catch {
      if (mine === this.wanted) this.state.set('unavailable');
    }
  }
}
