// Draws one player as SVG. The body is a small jointed rig, so he can turn
// around and step forward without the drawing being squashed flat.
import { LeaguePlayer, LeagueTeam } from './league';

export interface Pose {
  id: string;            // unique per SVG on the page (clip paths and gradients)
  turn: number;          // body angle: PI = back to the camera, 0 = facing front
  fold: number;          // arms: 0 = hanging, 1 = folded
  hipY: number;
  lean: number;
  leftFootY: number;
  rightFootY: number;
  swing: number;         // arm swing while stepping
  smile: boolean;
  blink: boolean;
  away: boolean;
  name: string;          // already escaped
  num: string;
}

export const STANDING: Pose = {
  id: 'p', turn: 0, fold: 1, hipY: 428, lean: 0, leftFootY: 808, rightFootY: 808,
  swing: 0, smile: false, blink: false, away: false, name: '', num: '',
};

type Pt = [number, number];
const INK = '#1a1230';
const RAD = Math.PI / 180;

const shape = (d: string, fill: string, width = 3.5) =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const flat = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d: string, colour: string, width: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
const mix = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function rotate(p: Pt, angle: number, c: Pt): Pt {
  const s = Math.sin(angle * RAD), k = Math.cos(angle * RAD), x = p[0] - c[0], y = p[1] - c[1];
  return [c[0] + x * k - y * s, c[1] + x * s + y * k];
}

/** Two-bone inverse kinematics: returns the knee and the ankle. */
function bend(hip: Pt, target: Pt, upper: number, lower: number, pole: Pt): [Pt, Pt] {
  const dx = target[0] - hip[0], dy = target[1] - hip[1], d = Math.hypot(dx, dy) || 1;
  const reach = Math.min(Math.max(d, Math.abs(upper - lower) + 1), upper + lower - 0.5);
  const ux = dx / d, uy = dy / d;
  const x = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(upper * upper - x * x, 0));
  const side = -uy * (pole[0] - hip[0]) + ux * (pole[1] - hip[1]) > 0 ? 1 : -1;
  return [
    [hip[0] + ux * x - uy * h * side, hip[1] + uy * x + ux * h * side],
    [hip[0] + ux * reach, hip[1] + uy * reach],
  ];
}

/** Forward kinematics for an arm hanging from a shoulder. */
function hang(shoulder: Pt, upper: number, fore: number): [Pt, Pt] {
  const elbow: Pt = [shoulder[0] - Math.sin(upper * RAD) * 108, shoulder[1] + Math.cos(upper * RAD) * 108];
  return [elbow, [elbow[0] - Math.sin(fore * RAD) * 104, elbow[1] + Math.cos(fore * RAD) * 104]];
}

/** A tapered limb segment with rounded ends. */
function bone(a: Pt, b: Pt, r1: number, r2: number): string {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const o = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
  const at = (c: Pt, r: number, t: number) =>
    `${(c[0] + Math.cos(t) * r).toFixed(1)} ${(c[1] + Math.sin(t) * r).toFixed(1)}`;
  return `M${at(a, r1, angle + o)}A${r1} ${r1} 0 ${o < Math.PI / 2 ? 1 : 0} 1 ${at(a, r1, angle - o)}` +
    `L${at(b, r2, angle - o)}A${r2} ${r2} 0 ${o > Math.PI / 2 ? 1 : 0} 1 ${at(b, r2, angle + o)}Z`;
}

/** Outlines all parts first, then fills them, so a joint has no seam. */
const solid = (parts: [string, string][]) =>
  parts.map(([d]) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`).join('') +
  parts.map(([d, fill]) => flat(d, fill)).join('');

const JAW = {
  confident: 'M258 96Q260 52 300 50Q340 52 342 96L341 132Q336 156 318 176Q300 186 282 176Q264 156 259 132Z',
  fierce: 'M259 94Q262 50 300 49Q338 50 341 94L338 134L326 166L310 184H290L274 166L262 134Z',
  grin: 'M256 98Q256 54 300 52Q344 54 344 98L343 132Q338 162 318 175Q300 184 282 175Q262 162 257 132Z',
  calm: 'M258 96Q258 52 300 50Q342 52 342 96L342 134L333 165L316 180H284L267 165L258 134Z',
  swagger: 'M260 94Q262 50 300 49Q338 50 340 94L338 130Q332 160 308 182Q300 186 292 182Q268 160 262 130Z',
};
const BROWS = {
  confident: 'M264 112Q278 103 294 112M306 112Q322 103 336 110',
  fierce: 'M263 106L295 117M305 117L337 106',
  grin: 'M264 110Q279 101 294 108M306 108Q321 101 336 110',
  calm: 'M264 112Q279 108 294 111M306 111Q321 108 336 112',
  swagger: 'M264 113Q279 108 294 113M306 109Q322 98 337 107',
};
const lips = (d: string, width: number) => line(d, '#7d2f2a', width);
const MOUTH = {
  confident: lips('M286 160Q300 166 317 156', 3.4),
  fierce: lips('M287 163Q301 159 315 163', 3.6),
  grin: '<path d="M283 156Q300 160 317 156Q312 172 300 172Q288 172 283 156Z" fill="#fff" stroke="#7d2f2a" stroke-width="2.6" stroke-linejoin="round"/>',
  calm: lips('M287 160Q300 164 313 160', 3.2),
  swagger: lips('M285 162Q303 166 318 153', 3.4),
};
// quiff, side part, curly crop, long, high fade
const HAIR = [
  'M256 104Q246 56 272 42Q284 20 316 24Q352 20 356 48Q356 58 348 62Q354 80 344 100Q340 74 322 68Q296 78 266 76Q258 88 256 104Z',
  'M256 108Q244 48 292 36Q346 26 352 68Q354 90 344 108Q340 80 326 68L286 62Q290 72 270 78Q258 90 256 108Z',
  'M256 108Q242 92 252 76Q244 56 266 52Q268 32 290 40Q304 24 320 40Q342 34 344 56Q362 64 350 82Q358 96 344 108Q340 78 320 76Q300 84 280 76Q262 82 256 108Z',
  'M256 112Q238 44 300 34Q364 40 346 112L358 170Q340 162 340 140Q342 96 324 74Q298 92 266 86Q254 100 260 140Q258 164 242 172Q256 140 256 112Z',
  'M262 92Q254 40 300 32Q344 30 340 80Q336 66 322 62Q290 68 270 66Q264 76 262 92Z',
];
const TORSO = 'M266 190Q300 208 334 190L366 198Q420 204 428 240Q428 280 388 300Q356 356 358 428Q300 448 242 428Q244 356 212 300Q172 280 172 240Q180 204 234 198Z';

function head(p: LeaguePlayer, o: Pose): string {
  const h = p.hair_colour, skin = p.skin_colour, mood = o.smile ? 'grin' : p.expression;
  const jaw = JAW[mood], cs = Math.cos(o.turn), sn = Math.sin(o.turn);
  const ears = shape('M260 118Q244 112 248 136Q252 158 268 154ZM340 118Q356 112 352 136Q348 158 332 154Z', skin) +
    line('M254 126q6 8 3 18M346 126q-6 8 -3 18', '#0004', 2);
  const skull = `<radialGradient id="sg${o.id}" cx=".4" cy=".38" r=".68"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a1505" stop-opacity=".42"/></radialGradient>` +
    flat(jaw, skin) + `<path d="${jaw}" fill="url(#sg${o.id})" stroke="#4a2414" stroke-width="2"/>` +
    line('M262 140Q268 158 284 172M338 140Q332 158 316 172', '#3a1505', 7, 'opacity=".12"');

  if (cs <= -0.3) {
    return ears + skull + shape('M255 120Q240 36 300 34Q362 38 345 120Q342 158 320 168Q300 160 280 168Q258 158 255 120Z', h);
  }

  const eye = (x: number, side: number) => o.blink
    ? line(`M${x - 12} 127Q${x} 132 ${x + 12} 127`, '#3a1c10', 2.6)
    : `<ellipse cx="${x}" cy="124" rx="17" ry="11" fill="#5a2a14" opacity=".14"/>` +
      flat(`M${x - 12} 126Q${x} ${mood === 'fierce' ? 120 : 117} ${x + 12} ${126 - side}Q${x} 134 ${x - 12} 126Z`, '#f6eee8') +
      `<circle cx="${x}" cy="125.6" r="5.2" fill="${p.eye_colour}"/><circle cx="${x}" cy="125.6" r="2.5" fill="#0d0705"/><circle cx="${x + 1.8}" cy="123.8" r="1.4" fill="#fff"/>` +
      line(`M${x - 13} 126Q${x} ${mood === 'fierce' ? 117 : 114} ${x + 13} ${125 - side}`, '#1d0d06', 2.8) +
      line(`M${x - 11} 117Q${x} 110 ${x + 12} 116M${x - 9} 132Q${x} 136 ${x + 10} 131`, '#3a1c10', 1.1, 'opacity=".45"');

  const moustache = flat('M281 156Q290 147 300 152Q310 147 319 156Q310 153 300 157Q290 153 281 156Z', h);
  const beard = [
    flat('M260 138Q266 156 282 155Q300 148 318 155Q334 156 340 138Q338 164 316 178Q300 185 284 178Q262 164 260 138ZM282 160Q300 178 318 160Q300 154 282 160Z', h, 'fill-rule="evenodd" opacity=".9"') + moustache,
    flat('M262 140Q272 156 284 154Q300 148 316 154Q328 156 338 140Q334 166 314 179Q300 184 286 179Q266 166 262 140Z', h, 'opacity=".18"'),
    '',
    moustache,
  ][(p.shirt_number + p.hair_style) % 4];

  const nose = flat('M303 120Q305 138 310 147Q305 153 298 151L304 146Z', '#5a2a14', 'opacity=".2"') +
    line('M297 122Q295 138 290 147', '#fff', 2.5, 'opacity=".14"') +
    line('M290 147Q292 153 297 151Q300 154 304 151Q309 153 310 147', '#6b3018', 1.8) +
    line('M289 166Q300 172 312 166', '#c9786a', 4, 'opacity=".7"');
  const features = eye(280, -1) + eye(320, 1) + line(BROWS[mood], h, 5) + nose + beard + MOUTH[mood];
  const fade = flat('M258 94Q256 70 270 58L268 122L260 130ZM342 94Q344 70 330 58L332 122L340 130Z', h, 'opacity=".55"');
  const profileNose = sn > 0.6 ? shape('M340 126Q356 140 351 147Q346 151 338 149', skin, 3) : '';
  const sideHair = sn > 0.45
    ? flat(`M262 60Q${262 - 30 * sn} 110 268 152Q${286 - 6 * sn} 140 ${282 + 4 * sn} 92Z`, h) : '';

  return ears + skull + profileNose +
    `<clipPath id="fc${o.id}"><path d="${jaw}"/></clipPath><g clip-path="url(#fc${o.id})">` +
    `<g transform="translate(${300 + 34 * sn} 0) scale(${0.4 + 0.6 * Math.max(cs, 0)} 1) translate(-300 0)">${features}</g>${fade}</g>` +
    shape(HAIR[p.hair_style], h, 1.6) +
    line('M266 72Q290 44 336 46M262 84Q282 56 318 56M270 62Q296 34 340 40', '#a8765a', 1.4, 'opacity=".45"') + sideHair;
}

function jersey(team: LeagueTeam, o: Pose): string {
  // Home shirts fade from the main colour into the second one; away shirts are white.
  const base = o.away ? '#f6f3ff' : `url(#kit${o.id})`;
  const fade = `<linearGradient id="kit${o.id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="${team.primary_colour}"/><stop offset=".95" stop-color="${team.second_colour}"/></linearGradient>`;
  const ink = o.away ? team.dark_colour : team.ink_colour;
  const a = team.trim_colour;
  // A thin halo keeps names and numbers readable over every panel colour.
  const halo = ink === '#ffffff' ? '#0009' : '#ffffffd9';
  const lettering = `<g stroke="${halo}" stroke-width="5" paint-order="stroke" stroke-linejoin="round">` + (Math.cos(o.turn) < 0
    ? `<text x="300" y="262" font-size="${o.name.length > 7 ? 27 : 34}" fill="${ink}">${o.name}</text>` +
      `<text x="300" y="368" font-size="104" fill="${ink}">${o.num}</text>`
    : `<g transform="translate(346 250) scale(.45)">${shape(team.crest_path, a, 7)}</g>` +
      `<text x="300" y="274" font-size="${Math.min(30, 148 / team.short_name.length).toFixed(1)}" fill="${ink}">${team.short_name}</text>` +
      `<text x="300" y="402" font-size="48" fill="${ink}">${o.num}</text>`) + '</g>';
  return shape('M270 150H330L344 200Q300 218 256 200Z', 'var(--skin)') +
    flat('M278 166Q300 192 322 166V184Q300 206 278 184Z', '#0000002e') + fade + shape(TORSO, base, 4) +
    `<clipPath id="tc${o.id}"><path d="${TORSO}"/></clipPath><g clip-path="url(#tc${o.id})">` +
    flat('M236 440C214 370 270 380 254 318C304 356 300 410 282 446ZM330 446C318 392 362 372 344 326C396 356 404 408 380 446Z', a) +
    flat('M336 190Q384 300 340 450H400V190Z', '#0004') +
    flat('M214 216L250 206L238 262L214 262ZM386 216L350 206L362 262L386 262Z', a) + '</g>' +
    line('M274 198Q300 230 326 198', team.collar_colour, 9) + lettering +
    line('M230 262Q264 292 297 264M303 264Q336 292 370 262M300 270V404', '#0003', 5) +
    shape('M242 414Q300 434 358 414L360 436Q300 456 240 436Z', team.dark_colour);
}

export function figure(p: LeaguePlayer, team: LeagueTeam, o: Pose): string {
  const skin = p.skin_colour, a = team.accent_colour, dark = team.dark_colour;
  const sleeve = o.away ? '#f6f3ff' : team.sleeve_colour;
  const cs = Math.cos(o.turn), sn = Math.sin(o.turn);
  const width = Math.hypot(cs, 0.55 * sn); // the body looks narrower side-on
  const hip: Pt = [300, o.hipY];
  const at = (x: number, y: number) => rotate([(x - 300) * width + hip[0], y - 428 + hip[1]], o.lean, hip);

  let legs = '';
  for (const [rootX, footX, footY, m] of [[262, 252, o.leftFootY, -1], [338, 348, o.rightFootY, 1]]) {
    const root = at(rootX, 430);
    const foot: Pt = [300 + (footX - 300) * width + sn * 12 * m, footY];
    const [knee, ankle] = bend(root, foot, 191, 190, [root[0] + m * 240, root[1] + 170]);
    const x = ankle[0] + sn * 14, y = ankle[1];
    legs += solid([[bone(root, knee, 54, 32), dark], [bone(knee, ankle, 32, 23), dark]]) +
      line(`M${root[0] + m * 24} ${root[1] + 14}L${knee[0] + m * 16} ${knee[1]}`, a, 9) +
      solid([[`M${x - 17} ${y - 6}L${x + 17} ${y - 6}L${x + m * 8 + 32} ${y + 30}Q${x + m * 8 + 34} ${y + 44} ${x + m * 8 + 16} ${y + 44}L${x + m * 8 - 28} ${y + 44}Q${x + m * 8 - 40} ${y + 30} ${x - 17} ${y - 6}Z`, a]]) +
      line(`M${x + m * 8 - 30} ${y + 35}h60`, '#fff', 6);
  }

  const shoulders = [at(194, 242), at(406, 242)];
  const folded: [Pt, Pt][] = [[at(188, 334), at(374, 312)], [at(412, 334), at(234, 326)]];
  const arms = shoulders.map((s, i) => {
    const side = i ? -1 : 1;
    const [e0, h0] = hang(s, side * 12 * width + o.lean + o.swing, side * 4 * width + o.lean + o.swing * 1.4);
    const elbow = mix(e0, folded[i][0], o.fold), hand = mix(h0, folded[i][1], o.fold);
    const cuff = mix(s, elbow, 0.66);
    const nx = (elbow[1] - s[1]) * 0.17, ny = (elbow[0] - s[0]) * 0.17;
    const angle = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) / RAD - 90;
    return solid([[bone(s, elbow, 37, 22), skin], [bone(elbow, hand, 27, 14), skin]]) +
      flat(bone(mix(s, elbow, 0.3), mix(elbow, hand, 0.8), 9, 3), '#0000001f') +
      solid([[bone(s, cuff, 40, 26), sleeve]]) +
      line(`M${cuff[0] - nx} ${cuff[1] + ny}L${cuff[0] + nx} ${cuff[1] - ny}`, o.away ? team.trim_colour : a, 7) +
      `<g transform="translate(${hand[0]} ${hand[1]}) rotate(${angle}) scale(1.2)">` +
      shape('M-11 -6Q-14 14 -5 22Q8 27 12 12L13 -6Z', skin, 3) +
      shape('M10 0Q21 6 15 17Q9 15 9 8Z', skin, 2.4) +
      line('M-6 13v7M0 14v8M6 13v7', '#0004', 1.6) + '</g>';
  }).join('');

  const upper = `<g transform="translate(${hip[0]} ${hip[1]}) rotate(${o.lean}) translate(-300 -428)">` +
    `<g transform="translate(${300 * (1 - width)} 0) scale(${width} 1)">${jersey(team, o).replace('var(--skin)', skin)}</g>` +
    `<g transform="rotate(${-o.lean * 0.7} 300 196) translate(300 184) scale(.93) translate(-300 -184)">${head(p, o)}</g></g>`;

  return `<g text-anchor="middle" font-family="Impact,'Arial Black',sans-serif">` +
    `<ellipse cx="300" cy="854" rx="${48 * width + 75}" ry="17" fill="#0007"/>${legs}` +
    (cs < 0 ? arms + upper : upper + arms) + '</g>';
}
