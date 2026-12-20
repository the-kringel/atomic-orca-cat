// Atomic Neon Cat x The Orca Observatory & pixel-art SVG renderer.
// Pure, zero dependencies, strict XML.
// Combines high-craft chibi WebP sprites (lib/sprites-data.mjs) for the Atomic Orbital Observatory
// with < 3 KB pure-SVG pixel fallback sprites.

import { CAST } from './cast.mjs';
import { SPRITE_URIS } from './sprites-data.mjs';

export function spriteUri(castId, state = 'playing') {
  if (castId === 'orca') {
    if (state === 'done') return SPRITE_URIS.orca_happy || SPRITE_URIS.orca;
    if (state === 'waiting') return SPRITE_URIS.orca_alert || SPRITE_URIS.orca;
    if (state === 'planned') return SPRITE_URIS.orca_sleep || SPRITE_URIS.orca;
  }
  return SPRITE_URIS[castId] || SPRITE_URIS.pirate || SPRITE_URIS.orca;
}

const FUR = '#46B2F0';       // Cyan tabby fur
const STRIPE = '#287CCE';    // Darker cyan tabby stripes & ear backs
const EAR_IN = '#FF8CB4';    // Pink inner ears
const INK = '#101428';       // Crisp dark ink eyes & outline accents
const HOODIE = '#242A60';    // Midnight navy hoodie
const ATOM = '#50E6F5';      // Glowing cyan chest atom logo
const AMBER = '#F5A524';     // Needs-you spotlight & raised paw

const TIER = {
  racer: '#1D9E75',
  chef: '#378ADD',
  engineer: '#BA7517',
  detective: '#D85A30',
  astronaut: '#A855F7',
};

const stamp = (f, x, y, rows, map, cls) =>
  rows.forEach((row, dy) =>
    [...row].forEach((ch, dx) => map[ch] && f(x + dx, y + dy, 1, 1, map[ch], cls)),
  );

// Cozy chibi pixel-art Atomic Neon Cat in a navy hoodie with glowing atom emblem.
// Head: x=8..21, y=7..15; ears: y=4..6; hoodie: x=7..22, y=16..22; paws: y=23..26; tail: x=4..6.
const catBody = (f, armFront = 0, armCls) => {
  // Tail
  f(4, 18, 2, 2, FUR);
  f(5, 20, 2, 2, STRIPE);
  // Ears
  f(8, 4, 3, 3, STRIPE);
  f(9, 5, 1, 2, EAR_IN);
  f(19, 4, 3, 3, STRIPE);
  f(20, 5, 1, 2, EAR_IN);
  // Head & tabby stripes
  f(8, 7, 14, 9, FUR);
  f(13, 7, 1, 2, STRIPE);
  f(16, 7, 1, 2, STRIPE);
  // Eyes & blush nose
  f(10, 10, 2, 2, INK);
  f(18, 10, 2, 2, INK);
  f(14, 13, 2, 1, EAR_IN);
  // Hoodie torso
  f(7, 16, 16, 7, HOODIE);
  // Chest atom emblem
  f(14, 17, 2, 1, ATOM);
  f(13, 18, 4, 2, ATOM);
  f(14, 20, 2, 1, ATOM);
  // Arms
  f(5, 17, 2, 4, HOODIE);
  f(23, 17 + armFront, 3, 3, HOODIE, armCls);
  // Animated paws
  f(8, 23, 3, 3, FUR, 'la');
  f(19, 23, 3, 3, FUR, 'lb');
};

const COSTUMES = {
  // Conductor: Orca hood with dorsal fin, white eye patches, glowing cyan bow tie, neon baton.
  orca: f => {
    catBody(f, -4, 'pr');
    stamp(
      f,
      7,
      0,
      [
        '.......KK.......',
        '......KKKK......',
        '......KKKK......',
        '..KKKKKKKKKKKK..',
        '.KKKKKKKKKKKKKK.',
        '.KKWWKKKKKKWWKK.',
        '.KKWWWKKKKWWWKK.',
        'KKKKKKKKKKKKKKKK',
        'KK............KK',
      ],
      { K: '#1A2238', W: '#F8FAFC' },
    );
    // Glowing cyan bow tie
    stamp(f, 12, 16, ['CC.CC', 'CCCCC', 'CC.CC'], { C: ATOM });
    // Neon conductor baton
    stamp(f, 26, 2, ['...c', '..c.', '..c.', '.w..', '.w..', 'k...'], { c: ATOM, w: '#F5F0E1', k: '#7A4A26' }, 'pr');
  },

  // Racer: racing helmet + fluttering checkered flag.
  racer: f => {
    catBody(f, -3);
    stamp(
      f,
      7,
      3,
      [
        '....rrrrrrrr....',
        '..rrrrrwwrrrrr..',
        '.rrrrrrwwrrrrrr.',
        '.rrrrrrwwrrrrrr.',
        '.kkkkkkkkkkkkkk.',
      ],
      { r: TIER.racer, w: '#F8F6F1', k: INK },
    );
    f(25, 2, 1, 12, '#94A3B8');
    stamp(f, 26, 2, ['wkwk', 'kwkw', 'wkwk'], { w: '#F8F6F1', k: INK }, 'flag');
  },

  // Spark (Neon Low): neon-lime bucket hat + waving glow stick.
  spark: f => {
    catBody(f, -4);
    stamp(
      f,
      7,
      2,
      [
        '....LLLLLLLL....',
        '..LLPLLLLLLPLL..',
        '.LLLLLLLLLLLLLL.',
        '..DDDDDDDDDDDD..',
        'LLLLLLLLLLLLLLLL',
      ],
      { L: '#A3E635', D: '#4D7C0F', P: '#FF3AB6' },
    );
    f(25, 2, 2, 10, '#A3E635', 'it');
    f(25, 3, 1, 7, '#ECFCCB', 'it');
  },

  // Chef: tall toque + frying pan & flipping egg.
  chef: f => {
    catBody(f, -4, 'pan');
    stamp(
      f,
      7,
      0,
      [
        '.....wwwwww.....',
        '...wwwwggwwww...',
        '..wwwwwwwwwwww..',
        '..wwwwgwwgwwww..',
        '..dddbbbbbbbbd..',
        '..dddbbbbbbbbd..',
      ],
      { w: '#F8FAFC', g: '#CBD5E1', b: TIER.chef, d: '#1E3A8A' },
    );
    f(23, 10, 6, 2, '#475569', 'pan');
    f(26, 12, 1, 1, '#475569', 'pan');
    f(24, 9, 3, 1, '#FBBF24', 'egg');
  },

  // Engineer: yellow hard hat + turning wrench.
  engineer: f => {
    catBody(f);
    stamp(
      f,
      7,
      3,
      [
        '....yyyyyyyy....',
        '..yyyyyhhyyyyy..',
        '.yyyyyyhhyyyyyy.',
        '.yyyyyyhhyyyyyy.',
        'dddddddddddddddd',
      ],
      { y: '#F5C542', h: '#FEF08A', d: TIER.engineer },
    );
    f(13, 4, 4, 2, TIER.engineer);
    stamp(f, 0, 10, ['.s.s', 'sss.', '.s..', '.s..'], { s: '#94A3B8' }, 'it');
  },

  // Detective: deerstalker cap + sweeping glowing magnifier.
  detective: f => {
    catBody(f, -3, 'it');
    stamp(
      f,
      7,
      2,
      [
        '.....bbbbbb.....',
        '...bbcbbcbbbb...',
        '..bbbbbbbbbbbb..',
        '.bcbbcbbcbbcbbb.',
        'dddddddddddddddd',
      ],
      { b: '#7A4A26', c: '#A0703F', d: TIER.detective },
    );
    stamp(f, 23, 2, ['.kkk.', 'k...k', 'k...k', '.kkk.'], { k: '#334155' }, 'it');
    f(24, 3, 3, 2, 'rgba(103,232,249,.65)', 'it');
    f(25, 6, 1, 4, '#7A4A26', 'it');
    f(24, 3, 1, 1, '#FFFFFF', 'gl');
  },

  // Astronaut: glass space dome + blinking violet antenna + gold star.
  astronaut: f => {
    catBody(f);
    f(7, 4, 16, 1, '#E2E8F0');
    f(6, 5, 1, 12, '#E2E8F0');
    f(23, 5, 1, 12, '#E2E8F0');
    f(7, 17, 16, 1, '#94A3B8');
    f(7, 5, 16, 12, 'rgba(169,214,245,.26)');
    f(9, 6, 2, 1, '#FFFFFF');
    f(9, 7, 1, 2, '#FFFFFF');
    f(14, 1, 2, 3, '#CBD5E1');
    f(14, 0, 2, 1, TIER.astronaut, 'ant');
    f(27, 4, 1, 3, '#FACC15', 'star');
    f(26, 5, 3, 1, '#FACC15', 'star');
  },

  // Cat Ross (Painter): fluffy afro + neon paint palette + brush.
  painter: f => {
    catBody(f, -4, 'pr');
    stamp(
      f,
      6,
      0,
      [
        '....aaaaaaaa....',
        '..aaaaaaaaaaaa..',
        '.aaaAaaaaaaAaaa.',
        'aaaaaaaaaaaaaaaa',
        'aaAaaaaaaaaaaAaa',
        'aa............aa',
      ],
      { a: '#5B3A24', A: '#7A5236' },
    );
    stamp(f, 0, 18, ['.pppppp', 'pRpYpBp', 'ppGpppp', '.ppppp'], {
      p: '#D9B27C',
      R: '#FF3AB6',
      Y: '#FACC15',
      B: '#38BDF8',
      G: '#34D399',
    });
    stamp(f, 26, 3, ['..c', '.c.', '.e.', 'e..', 'e..'], { c: '#FF3AB6', e: '#8B5A2B' }, 'pr');
  },

  // Pirate Cat: tricorn hat + eyepatch + cutlass.
  pirate: f => {
    catBody(f);
    stamp(
      f,
      6,
      2,
      [
        '.kk..........kk.',
        '.kkk..kkkk..kkk.',
        '..kkkkkwwkkkkk..',
        '..kkkkkkkkkkkk..',
        '.gggggggggggggg.',
      ],
      { k: '#334155', w: '#F8FAFC', g: '#FACC15' },
    );
    f(10, 10, 10, 1, INK);
    f(17, 10, 4, 3, INK);
    f(27, 7, 1, 9, '#E2E8F0', 'it');
    f(26, 16, 3, 1, '#7A4A26', 'it');
  },
};

function draw(id) {
  const solid = new Map();
  const glass = [];
  const order = ['bd'];
  const f = (x, y, w, h, c, cls = 'bd') => {
    if (!order.includes(cls)) order.push(cls);
    if (c.startsWith('rgba')) {
      glass.push({ cls, d: `M${x} ${y}h${w}v${h}h-${w}z`, c });
      return;
    }
    if (!solid.has(cls)) solid.set(cls, new Map());
    const cells = solid.get(cls);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        cells.set(`${x + i},${y + j}`, c);
      }
    }
  };
  (COSTUMES[id] ?? COSTUMES.pirate)(f);

  const groupOf = cls => {
    const byColor = new Map();
    for (const [key, c] of solid.get(cls) ?? []) {
      const [x, y] = key.split(',').map(Number);
      if (!byColor.has(c)) byColor.set(c, new Map());
      const rows = byColor.get(c);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(x);
    }
    let out = '';
    for (const [c, rows] of byColor) {
      const runs = [];
      for (const [y, xs] of [...rows].sort((a, b) => a[0] - b[0])) {
        xs.sort((a, b) => a - b);
        for (let i = 0; i < xs.length; ) {
          let j = i;
          while (xs[j + 1] === xs[j] + 1) j++;
          const open = runs.find(r => r.x === xs[i] && r.w === j - i + 1 && r.y + r.h === y);
          if (open) open.h++;
          else runs.push({ x: xs[i], y, w: j - i + 1, h: 1 });
          i = j + 1;
        }
      }
      out += `<path fill="${c}" d="${runs.map(r => `M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}z`).join('')}"/>`;
    }
    for (const g of glass.filter(g => g.cls === cls)) {
      out += `<path fill="${g.c}" d="${g.d}"/>`;
    }
    return out;
  };

  const props = order
    .filter(k => !['bd', 'la', 'lb'].includes(k))
    .map(k => `<g class="${k}">${groupOf(k)}</g>`)
    .join('');
  return `<g class="bd">${groupOf('bd')}${props}</g><g class="la">${groupOf('la')}</g><g class="lb">${groupOf('lb')}</g>`;
}

const HAND = ['.a.a.a', '.a.a.a', '.aaaaa', 'aaaaaa', '.aaaa.', '..aa..'];
const hand = () =>
  `<g data-hand="" class="hd"><path fill="${AMBER}" d="${HAND.flatMap((row, y) => [...row].map((ch, x) => (ch === 'a' ? `M${x} ${y}h1v1h-1z` : ''))).join('')}"/></g>`;
const BROKEN =
  '<path data-broken="" fill="none" stroke="#EF4444" stroke-width="1.2" d="M4 8l3 3-3 3 3 3-3 3 3 3"/>';
const CHECK = ['.ggggg.', 'ggggggg', 'gggggwg', 'ggggwgg', 'gwgwggg', 'ggwgggg', '.ggggg.'];
const cellsOf = (rows, ch) =>
  rows.flatMap((row, y) => [...row].map((c, x) => (c === ch ? `M${x} ${y}h1v1h-1z` : ''))).join('');
const check = () =>
  `<g data-check=""><path fill="#1D9E75" d="${cellsOf(CHECK, 'g')}"/><path fill="#FFFFFF" d="${cellsOf(CHECK, 'w')}"/></g>`;

export function creature(id, state) {
  const body = draw(id);
  const run = state === 'playing' ? ' run' : '';
  const look = state === 'planned' ? ' opacity=".4"' : state === 'failed' ? ' opacity=".7"' : '';
  const mark =
    state === 'waiting' ? hand() : state === 'done' ? check() : state === 'failed' ? BROKEN : '';
  return `<g class="c-${id}${run}"${look} shape-rendering="crispEdges">${body}${mark}</g>`;
}

export const ART_CSS = `<style>
g{transform-box:fill-box}
.run .la{animation:st .5s steps(1) infinite}.run .lb{animation:st .5s steps(1) infinite -.25s}
.run .bd{animation:bob .5s steps(1) infinite -.125s}
@keyframes st{50%{transform:translateY(-1px)}}@keyframes bob{50%{transform:translateY(1px)}}@keyframes blink{50%{opacity:.15}}
.c-astronaut.run{animation:float 1s ease-in-out infinite}
.c-astronaut.run .la,.c-astronaut.run .lb,.c-astronaut.run .bd{animation:none}
.c-astronaut.run .ant{animation:blink 1s steps(1) infinite}.c-astronaut.run .star{animation:blink .5s steps(1) infinite -.25s}
@keyframes float{50%{transform:translateY(-2px)}}
.c-detective.run .it{animation:scan 1s steps(1) infinite}.c-detective.run .gl{animation:blink 1s steps(1) infinite -.5s}
@keyframes scan{25%{transform:translate(-1px,1px)}50%{transform:translate(-2px,2px)}75%{transform:translate(-1px,1px)}}
.c-engineer.run .it{transform-origin:100% 100%;animation:twist .5s ease-in-out infinite}
@keyframes twist{50%{transform:rotate(-35deg)}}
.c-chef.run .pan{transform-origin:0 50%;animation:tilt 1s ease-in-out infinite}
.c-chef.run .egg{animation:flip 1s ease-in-out infinite}
@keyframes tilt{20%,40%{transform:rotate(-12deg)}}@keyframes flip{30%{transform:translateY(-5px) scaleY(-1)}60%{transform:translateY(0)}}
.c-racer.run .la{animation-duration:.25s}.c-racer.run .lb{animation-duration:.25s;animation-delay:-.125s}
.c-racer.run .flag{transform-origin:0 50%;animation:wave .25s steps(1) infinite}
@keyframes wave{50%{transform:skewY(-12deg) scaleX(.85)}}
.c-spark.run .it{transform-origin:50% 100%;animation:baton .5s ease-in-out infinite}
.c-pirate.run .it{transform-origin:50% 100%;animation:fence .5s ease-in-out infinite}
@keyframes fence{50%{transform:rotate(25deg)}}
.c-orca.run .pr{transform-origin:0 100%;animation:baton .5s ease-in-out infinite}
.c-painter.run .pr{transform-origin:0 100%;animation:baton 1s ease-in-out infinite}
@keyframes baton{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
.hd{transform-origin:50% 100%;animation:hwave .5s ease-in-out infinite}
@keyframes hwave{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

export function creatureSvg(id, state, size = 48) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1 30 30" width="${size}" height="${size}">${ART_CSS}${creature(id, state)}</svg>`;
}

const STATE_HEX = {
  planned: '#888780',
  playing: '#38BDF8',
  waiting: '#F5A524',
  done: '#1D9E75',
  failed: '#EF4444',
};
const CAPS = { wings: 4, stage: 6, bows: 4 };
const SCENE_CSS = `<style>
.beam{transform-box:fill-box;transform-origin:50% 0;animation:sway 4s ease-in-out infinite}
.beam.b2{animation-delay:-2s}.beam.amber{animation:pulse 1s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes pulse{50%{opacity:.45}}
.note{animation:rise 2.4s linear infinite;opacity:0}.note.n2{animation-delay:-.8s}.note.n3{animation-delay:-1.6s}
@keyframes rise{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(14px,-34px);opacity:0}}
</style>`;
const SCENE_DEFS = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141926"/><stop offset="1" stop-color="#0B0F19"/></linearGradient>
<linearGradient id="bc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38BDF8" stop-opacity=".30"/><stop offset="1" stop-color="#38BDF8" stop-opacity=".03"/></linearGradient>
<linearGradient id="ba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F5A524" stop-opacity=".55"/><stop offset="1" stop-color="#F5A524" stop-opacity=".08"/></linearGradient>
<radialGradient id="pc"><stop offset="0" stop-color="#38BDF8" stop-opacity=".28"/><stop offset="1" stop-color="#38BDF8" stop-opacity="0"/></radialGradient>
<radialGradient id="pa"><stop offset="0" stop-color="#F5A524" stop-opacity=".5"/><stop offset="1" stop-color="#F5A524" stop-opacity="0"/></radialGradient>
</defs>`;
const f1 = n => (Math.round(n * 10) / 10).toString();
const placed = (id, state, x, y, size) =>
  `<svg x="${f1(x)}" y="${f1(y)}" width="${f1(size)}" height="${f1(size)}" viewBox="0 -1 30 30" overflow="visible">${creature(id, state)}</svg>`;
const label = (x, y, text, fill = '#E2E8F0') =>
  `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="700" fill="${fill}">${text}</text>`;
const more = (x, y, n) => (n > 0 ? `<g data-more="${n}">${label(x, y, `+${n}`)}</g>` : '');
const byNo = (a, b) => (a.no ?? 1e9) - (b.no ?? 1e9);
const byNeed = (a, b) => (a.state === 'waiting' ? 0 : 1) - (b.state === 'waiting' ? 0 : 1) || byNo(a, b);

export function sceneSvg(conductor, players, width = 560) {
  const W = Math.max(360, Math.round(width) || 560);
  const H = 152;
  const floor = H - 24;
  const wings = players.filter(p => p.state === 'planned').sort(byNo);
  const stage = players.filter(p => p.state === 'playing' || p.state === 'waiting');
  const bows = players.filter(p => p.state === 'done' || p.state === 'failed');
  const shownWings = wings.slice(0, CAPS.wings);
  const shownStage = [...stage].sort(byNeed).slice(0, CAPS.stage).sort(byNo);
  const shownBows = bows.slice(0, CAPS.bows);

  const orcaX = shownWings.length ? 22 + shownWings.length * 22 + 12 : 30;
  const left = orcaX + 64;
  const right = W - 26 - (shownBows.length ? shownBows.length * 28 + 10 : 0);
  const step = shownStage.length ? (right - left) / shownStage.length : 0;
  const size = Math.max(28, Math.min(48, step - 4));

  const out = [SCENE_CSS, SCENE_DEFS, `<rect width="${W}" height="${H}" rx="12" fill="url(#sky)"/>`];
  // Ambient neon pixel stars
  for (const [sx, sy, sc] of [
    [90, 24, '#38BDF8'],
    [180, 18, '#C4A0F6'],
    [310, 28, '#FF3AB6'],
    [430, 20, '#38BDF8'],
    [495, 32, '#C4A0F6'],
  ]) {
    if (sx < W - 30) out.push(`<rect x="${sx}" y="${sy}" width="2" height="2" fill="${sc}" opacity=".55"/>`);
  }
  // Cyber-deck floor
  out.push(`<rect x="0" y="${floor}" width="${W}" height="${H - floor}" fill="#171E30"/>`);
  out.push(`<rect x="0" y="${floor}" width="${W}" height="2" fill="#22D3EE" opacity=".55"/>`);
  for (let x = 18; x < W; x += 48) {
    out.push(`<rect x="${x}" y="${floor + 2}" width="1" height="${H - floor - 6}" fill="#26314A"/>`);
  }
  out.push(`<rect x="0" y="${H - 4}" width="${W}" height="4" fill="#0B0F19"/>`);

  // Spotlights
  shownStage.forEach((p, i) => {
    const cx = left + step * (i + 0.5);
    const amber = p.state === 'waiting';
    out.push(
      `<polygon data-beam="${amber ? 'amber' : 'cyan'}" class="beam${amber ? ' amber' : i % 2 ? ' b2' : ''}" points="${f1(cx - 6)},10 ${f1(cx + 6)},10 ${f1(cx + 34)},${floor + 6} ${f1(cx - 34)},${floor + 6}" fill="url(#${amber ? 'pa' : 'bc'})"/>`,
    );
    out.push(`<ellipse cx="${f1(cx)}" cy="${floor + 4}" rx="34" ry="7" fill="url(#${amber ? 'pa' : 'pc'})"/>`);
  });

  // Wings (up next)
  shownWings.forEach((p, i) => out.push(placed(p.cast, 'planned', 22 + i * 22, floor - 25, 28)));
  out.push(more(22 + shownWings.length * 11, floor - 34, wings.length - shownWings.length));

  // Orca podium
  out.push(`<rect x="${orcaX - 2}" y="${floor - 9}" width="50" height="10" rx="2" fill="#242A60"/>`);
  out.push(`<rect x="${orcaX - 2}" y="${floor - 9}" width="50" height="2" fill="#38BDF8"/>`);
  const orca =
    conductor === 'planned'
      ? creature('orca', 'planned').replace(' opacity=".4"', '')
      : creature('orca', conductor);
  out.push(`<svg x="${orcaX}" y="${floor - 52}" width="46" height="46" viewBox="0 -1 30 30" overflow="visible">${orca}</svg>`);
  if (conductor === 'playing') {
    const noteColors = ['#38BDF8', '#FF3AB6', '#C4A0F6'];
    ['', ' n2', ' n3'].forEach((n, i) =>
      out.push(
        `<g class="note${n}" fill="${noteColors[i]}"><rect x="${orcaX + 44 + i * 5}" y="${floor - 64}" width="1.6" height="8"/><ellipse cx="${f1(orcaX + 42.6 + i * 5)}" cy="${floor - 56}" rx="2.6" ry="2"/></g>`,
      ),
    );
  }

  // Active stage
  shownStage.forEach((p, i) => {
    const cx = left + step * (i + 0.5);
    out.push(placed(p.cast, p.state, cx - size / 2, floor - size + 3, size));
    if (p.no !== undefined) {
      out.push(
        `<g data-no="${p.no}"><circle cx="${f1(cx + size / 2 - 2)}" cy="${f1(floor - size - 2)}" r="7.5" fill="${STATE_HEX[p.state]}"/>${label(cx + size / 2 - 2, floor - size + 1.4, p.no, '#0B0F19')}</g>`,
      );
    }
  });
  out.push(more(right - 8, floor - size - 14, stage.length - shownStage.length));

  // Curtain call (done / failed)
  shownBows.forEach((p, i) => out.push(placed(p.cast, p.state, right + 6 + i * 28, floor - 27, 30)));
  out.push(more(right + 6 + shownBows.length * 14, floor - 36, bows.length - shownBows.length));

  // Cyber-neon curtains
  for (const x0 of [0, W - 18]) {
    for (let i = 0; i < 3; i++) {
      out.push(`<rect x="${x0 + i * 6}" y="0" width="6" height="${floor + 2}" fill="${i % 2 ? '#1E1B4B' : '#312E81'}"/>`);
    }
  }
  out.push(`<rect x="0" y="0" width="${W}" height="8" fill="#312E81"/>`);
  for (let x = 8; x < W; x += 18) {
    out.push(`<circle cx="${x}" cy="8" r="5" fill="#312E81"/><circle cx="${x}" cy="7" r="3.5" fill="#4338CA"/>`);
  }
  out.push(`<rect x="0" y="0" width="${W}" height="2.5" fill="#FF3AB6"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ART_CSS}${out.join('')}</svg>`;
}

const escXml = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ORRERY_CSS = `<style>
.orb-float{animation:ofloat 3s ease-in-out infinite}
.orb-float.b2{animation-delay:-1.5s}
@keyframes ofloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.orb-pulse{animation:opulse 1.3s ease-in-out infinite}
@keyframes opulse{0%,100%{opacity:.95}50%{opacity:.35}}
.orb-spin{transform-box:fill-box;transform-origin:50% 50%;animation:ospin 18s linear infinite}
@keyframes ospin{to{transform:rotate(360deg)}}
.orb-node{cursor:pointer}
.orb-node:hover .pod-ring{stroke-width:2.5}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

// Interactive Atomic Orbital Observatory ("The Orrery"):
// Center nucleus = Orca Captain; 3 concentric Bohr shells = Gemini atomic models;
// Left dock = Launch Bay (planned); Right dock = Splashdown (done/failed).
export function orrerySvg(conductor, rows = [], width = 560) {
  const W = Math.max(400, Math.round(width) || 560);
  const H = 236;
  const cx = Math.round(W / 2);
  const cy = Math.round(H / 2) + 4;

  const planned = rows.filter(r => r.state === 'planned').sort((a, b) => (a.taskNo ?? 999) - (b.taskNo ?? 999));
  const active = rows.filter(r => r.id !== 'main' && (r.state === 'playing' || r.state === 'waiting'));
  const finished = rows.filter(r => r.id !== 'main' && (r.state === 'done' || r.state === 'failed'));

  const shownPlanned = planned.slice(0, 4);
  const shownActive = [...active]
    .sort((a, b) => (a.state === 'waiting' ? 0 : 1) - (b.state === 'waiting' ? 0 : 1) || (a.taskNo ?? 999) - (b.taskNo ?? 999))
    .slice(0, 8);
  const shownDone = finished.slice(0, 4);

  // Deduplicate embedded sprite data URIs in <defs>
  const orcaKey =
    conductor === 'done' ? 'orca_happy' : conductor === 'waiting' ? 'orca_alert' : conductor === 'planned' ? 'orca_sleep' : 'orca';
  const usedKeys = new Set([orcaKey]);
  for (const r of [...shownPlanned, ...shownActive, ...shownDone]) {
    usedKeys.add(r.cast in SPRITE_URIS ? r.cast : 'pirate');
  }

  const defs = [
    `<linearGradient id="space" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f1d"/><stop offset="1" stop-color="#060912"/></linearGradient>`,
    `<radialGradient id="nebula" cx="50%" cy="48%" r="55%"><stop offset="0" stop-color="#1e2948" stop-opacity=".65"/><stop offset="65%" stop-color="#131930" stop-opacity=".2"/><stop offset="100%" stop-color="#060912" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="coreGlow"><stop offset="0" stop-color="#38bdf8" stop-opacity=".35"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>`,
  ];
  for (const k of usedKeys) {
    const uri = SPRITE_URIS[k] || SPRITE_URIS.pirate;
    defs.push(`<image id="sp-${k}" href="${uri}" width="48" height="48" preserveAspectRatio="xMidYMid meet"/>`);
  }

  const out = [
    ORRERY_CSS,
    `<defs>${defs.join('')}</defs>`,
    `<rect width="${W}" height="${H}" rx="12" fill="url(#space)"/>`,
    `<rect width="${W}" height="${H}" rx="12" fill="url(#nebula)"/>`,
  ];

  // Crisp subtle starfield
  const stars = [
    [44, 26, '#38bdf8'], [118, 18, '#c4a0f6'], [196, 34, '#e2e8f0'], [364, 22, '#38bdf8'],
    [442, 30, '#f472b6'], [514, 20, '#c4a0f6'], [82, 208, '#e2e8f0'], [480, 212, '#38bdf8'],
  ];
  for (const [sx, sy, sc] of stars) {
    if (sx < W - 16) out.push(`<circle cx="${sx}" cy="${sy}" r="1.2" fill="${sc}" opacity=".65"/>`);
  }

  // Concentric Bohr atomic shells
  const shells = [
    { rx: 84, ry: 46, label: 'He · Ne1' },
    { rx: 138, ry: 74, label: 'Ne2–4' },
    { rx: 192, ry: 98, label: 'C · Recon' },
  ];
  for (const sh of shells) {
    out.push(`<ellipse cx="${cx}" cy="${cy}" rx="${sh.rx}" ry="${sh.ry}" fill="none" stroke="#38bdf8" stroke-opacity=".18" stroke-width="1" stroke-dasharray="3 4"/>`);
  }

  // Subtle shell labels along bottom
  out.push(`<text x="${cx}" y="${cy + 46 + 11}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" fill="#64748b">He · Ne1</text>`);
  out.push(`<text x="${cx}" y="${cy + 74 + 11}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" fill="#64748b">Ne2–4</text>`);
  out.push(`<text x="${cx}" y="${cy + 98 + 11}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" fill="#64748b">C · Recon</text>`);

  // Center Nucleus + Orca Captain
  out.push(`<circle cx="${cx}" cy="${cy}" r="36" fill="url(#coreGlow)"/>`);
  out.push(`<circle cx="${cx}" cy="${cy}" r="28" fill="#0f172a" stroke="${conductor === 'waiting' ? '#f5a524' : '#38bdf8'}" stroke-width="1.5" stroke-opacity=".75"/>`);
  if (conductor === 'playing') {
    out.push(`<g class="orb-spin"><circle cx="${cx + 28}" cy="${cy}" r="2.5" fill="#38bdf8"/><circle cx="${cx - 28}" cy="${cy}" r="2" fill="#c4a0f6"/></g>`);
  }
  out.push(`<g class="${conductor === 'playing' ? 'orb-float' : ''}"><use href="#sp-${orcaKey}" x="${cx - 24}" y="${cy - 25}" width="48" height="48"/></g>`);

  // Active & Waiting orbital pods placed on their matching atomic shell
  const byShell = new Map([[1, []], [2, []], [3, []]]);
  for (const r of shownActive) {
    const shIdx = Math.max(1, Math.min(3, CAST[r.cast]?.shell || 2));
    byShell.get(shIdx).push(r);
  }
  for (const [shIdx, list] of byShell) {
    const sh = shells[shIdx - 1];
    list.forEach((r, idx) => {
      const angle = ((idx + 0.5) / list.length) * Math.PI * 2 - Math.PI / 2 + (shIdx - 1) * 0.45;
      const px = Math.round(cx + Math.cos(angle) * sh.rx);
      const py = Math.round(cy + Math.sin(angle) * sh.ry);
      const isWait = r.state === 'waiting';
      const ringColor = isWait ? '#f5a524' : CAST[r.cast]?.color || '#38bdf8';
      const spKey = r.cast in SPRITE_URIS ? r.cast : 'pirate';
      const elem = CAST[r.cast]?.element || 'H';
      const workerId = escXml(r.rawId || r.id);
      const titleTip = escXml(r.title);

      out.push(
        `<line data-beam="${isWait ? 'amber' : 'cyan'}" x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="${ringColor}" stroke-opacity="${isWait ? '.7' : '.32'}" stroke-width="${isWait ? '1.8' : '1'}" stroke-dasharray="${isWait ? '4 2' : '2 3'}"/>`,
      );
      out.push(
        `<g class="orb-node ${r.state === 'playing' ? 'orb-float' : ''}${idx % 2 ? ' b2' : ''}" data-worker-id="${workerId}" data-state="${r.state}"${r.taskNo !== undefined ? ` data-no="${r.taskNo}"` : ''}><title>${titleTip}</title>`,
      );
      if (isWait) {
        out.push(`<circle class="orb-pulse" cx="${px}" cy="${py}" r="26" fill="none" stroke="#f5a524" stroke-width="2"/>`);
      }
      out.push(`<circle class="pod-ring" cx="${px}" cy="${py}" r="21" fill="#0f172a" stroke="${ringColor}" stroke-width="1.6"/>`);
      out.push(`<use href="#sp-${spKey}" x="${px - 19}" y="${py - 20}" width="38" height="38"/>`);
      // Element pill bottom-left
      out.push(`<rect x="${px - 22}" y="${py + 12}" width="22" height="11" rx="5.5" fill="#1e293b" stroke="${ringColor}" stroke-width=".8"/>`);
      out.push(`<text x="${px - 11}" y="${py + 20}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" fill="#e2e8f0">${escXml(elem)}</text>`);
      // Task number or waiting beacon top-right
      if (isWait) {
        out.push(`<circle cx="${px + 16}" cy="${py - 16}" r="7.5" fill="#f5a524"/><text x="${px + 16}" y="${py - 13}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="#0b0f19">!</text>`);
      } else if (r.taskNo !== undefined) {
        out.push(`<circle cx="${px + 16}" cy="${py - 16}" r="7" fill="${ringColor}"/><text x="${px + 16}" y="${py - 13}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8.5" font-weight="700" fill="#0b0f19">${r.taskNo}</text>`);
      }
      out.push(`</g>`);
    });
  }

  // Left Dock: Launch Bay (Up Next)
  out.push(`<text x="30" y="20" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8.5" font-weight="600" fill="#64748b">Launch</text>`);
  shownPlanned.forEach((r, i) => {
    const py = 46 + i * 44;
    const spKey = r.cast in SPRITE_URIS ? r.cast : 'pirate';
    const dotColor = r.isReady === false ? '#64748b' : '#1d9e75';
    out.push(`<g opacity=".55"><circle cx="30" cy="${py}" r="16" fill="#0f172a" stroke="#334155" stroke-width="1"/><use href="#sp-${spKey}" x="15" y="${py - 16}" width="30" height="30"/><circle cx="42" cy="${py - 12}" r="4" fill="${dotColor}"/></g>`);
  });
  if (planned.length > shownPlanned.length) {
    out.push(`<text x="30" y="224" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="#94a3b8">+${planned.length - shownPlanned.length}</text>`);
  }

  // Right Dock: Splashdown (Done / Failed)
  const rxDock = W - 30;
  out.push(`<text x="${rxDock}" y="20" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8.5" font-weight="600" fill="#64748b">Docked</text>`);
  shownDone.forEach((r, i) => {
    const py = 46 + i * 44;
    const spKey = r.cast in SPRITE_URIS ? r.cast : 'pirate';
    const ok = r.state === 'done';
    const workerId = escXml(r.rawId || r.id);
    out.push(
      `<g class="orb-node" data-worker-id="${workerId}" data-state="${r.state}"><title>${escXml(r.title)}</title><circle class="pod-ring" cx="${rxDock}" cy="${py}" r="16" fill="#0f172a" stroke="${ok ? '#1d9e75' : '#ef4444'}" stroke-width="1.3"/><use href="#sp-${spKey}" x="${rxDock - 15}" y="${py - 16}" width="30" height="30"/><circle cx="${rxDock + 12}" cy="${py - 12}" r="5.5" fill="${ok ? '#1d9e75' : '#ef4444'}"/><text x="${rxDock + 12}" y="${py - 9.5}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" fill="#ffffff">${ok ? '✓' : '✗'}</text></g>`,
    );
  });
  if (finished.length > shownDone.length) {
    out.push(`<text x="${rxDock}" y="224" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="#94a3b8">+${finished.length - shownDone.length}</text>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${out.join('')}</svg>`;
}
