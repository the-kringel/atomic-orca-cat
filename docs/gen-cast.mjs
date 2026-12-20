// Draws the README Atomic Orbital Crew Poster (docs/cast.svg) and one badge per crew member
// (docs/cast/<id>.svg) from the chibi pixel-art WebP sprites in lib/sprites-data.mjs.
// Run: npm run gen:cast
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAST } from '../lib/cast.mjs';
import { SPRITE_URIS } from '../lib/sprites-data.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SEAT = {
  orca: 'Main Session · Nucleus',
  racer: 'Helium · low · Shell 1',
  spark: 'Neon · low · Shell 1',
  chef: 'Neon · medium · Shell 2',
  engineer: 'Neon · high · Shell 2',
  detective: 'Neon · xhigh · Shell 2',
  astronaut: 'Carbon · high · Shell 3',
  painter: 'Nano Banana · Shell 3',
  pirate: 'Research · Browser · Shell 3',
};
const FONT = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const W = 980;
const CELL = 154;
const SIZE = 92;

const seat = (id, x, y, size = SIZE) => {
  const c = CAST[id];
  const uri = SPRITE_URIS[id] ?? '';
  const half = size / 2;
  return `<g>
  <circle cx="${x}" cy="${y + half}" r="${half + 5}" fill="${c.color}" fill-opacity="0.14" stroke="${c.color}" stroke-width="1.5" stroke-opacity="0.65"/>
  <image x="${x - half}" y="${y}" width="${size}" height="${size}" href="${uri}" preserveAspectRatio="xMidYMid meet"/>
  <rect x="${x + half - 22}" y="${y - 4}" width="32" height="17" rx="8.5" fill="#0f172a" stroke="${c.color}" stroke-width="1.2"/>
  <text x="${x + half - 6}" y="${y + 8}" text-anchor="middle" font-family="${MONO}" font-size="9.5" font-weight="700" fill="${c.color}">${esc(c.element)}</text>
  <text x="${x}" y="${y + size + 20}" text-anchor="middle" font-family="${FONT}" font-size="13.5" font-weight="700" fill="#f1f5f9">${esc(c.title)}</text>
  <text x="${x}" y="${y + size + 36}" text-anchor="middle" font-family="${FONT}" font-size="11" fill="#94a3b8">${esc(SEAT[id])}</text>
</g>`;
};

const row = (ids, y) => ids.map((id, i) => seat(id, W / 2 + (i - (ids.length - 1) / 2) * CELL, y)).join('\n');
const label = (text, y) =>
  `<text x="32" y="${y}" font-family="${FONT}" font-size="11.5" font-weight="700" letter-spacing="1.2" fill="#38bdf8">${text}</text>`;

const lineup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 640" width="${W}" height="640">
<defs>
  <radialGradient id="bg-nebula" cx="50%" cy="22%" r="68%">
    <stop offset="0%" stop-color="#172044"/>
    <stop offset="60%" stop-color="#0b1022"/>
    <stop offset="100%" stop-color="#070b17"/>
  </radialGradient>
</defs>
<rect width="${W}" height="640" rx="18" fill="url(#bg-nebula)" stroke="#1e293b" stroke-width="2"/>
<ellipse cx="${W / 2}" cy="84" rx="140" ry="44" fill="none" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="4 6"/>
<ellipse cx="${W / 2}" cy="84" rx="220" ry="68" fill="none" stroke="#a78bfa" stroke-opacity="0.16" stroke-width="1" stroke-dasharray="3 7"/>
${seat('orca', W / 2, 22, 118)}
${label('ATOMIC ORBITAL CREW · GEMINI MODEL ECOSYSTEM', 216)}
${row(['racer', 'spark', 'chef', 'engineer', 'detective', 'astronaut'], 234)}
${label('SPECIALISTS · BUILT-IN ANTIGRAVITY SUBAGENTS', 426)}
${row(['painter', 'pirate'], 444)}
</svg>
`;

const badgeSvg = id => {
  const c = CAST[id];
  const uri = SPRITE_URIS[id] ?? '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">
<circle cx="40" cy="40" r="36" fill="#0b1022" stroke="${c.color}" stroke-width="2"/>
<image x="8" y="8" width="64" height="64" href="${uri}" preserveAspectRatio="xMidYMid meet"/>
<rect x="48" y="4" width="28" height="16" rx="8" fill="#0f172a" stroke="${c.color}" stroke-width="1.2"/>
<text x="62" y="15" text-anchor="middle" font-family="${MONO}" font-size="9" font-weight="700" fill="${c.color}">${esc(c.element)}</text>
</svg>`;
};

mkdirSync(join(here, 'cast'), { recursive: true });
writeFileSync(join(here, 'cast.svg'), lineup, 'utf8');
for (const id of Object.keys(CAST)) {
  writeFileSync(join(here, 'cast', `${id}.svg`), badgeSvg(id), 'utf8');
}
console.log(`docs/cast.svg ${lineup.length} bytes, ${Object.keys(CAST).length} badges`);
