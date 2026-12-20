import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ART_CSS, creature, creatureSvg, orrerySvg, sceneSvg, spriteUri } from '../lib/art.mjs';
import { CAST } from '../lib/cast.mjs';

const IDS = Object.keys(CAST);
const STATES = ['planned', 'playing', 'waiting', 'done', 'failed'];

function xmlProblem(svg) {
  const open = [];
  for (const [tag] of svg.replace(/<style>[\s\S]*?<\/style>/g, '<style></style>').matchAll(/<[^>]*>/g)) {
    if (!/^<\/?[A-Za-z][\w:-]*(\s+[A-Za-z_:][\w:.-]*="[^"<]*")*\s*\/?>$/.test(tag)) {
      return tag.slice(0, 80);
    }
    const name = tag.match(/^<\/?([\w:-]+)/)?.[1] ?? '';
    if (tag.startsWith('</')) {
      if (open.pop() !== name) return `unbalanced </${name}>`;
    } else if (!tag.endsWith('/>')) {
      open.push(name);
    }
  }
  return open.length ? `unclosed <${open.at(-1)}>` : undefined;
}

test('every costumed Atomic Neon Cat draws <path> within 3 KB and valid XML', () => {
  for (const id of IDS) {
    for (const s of STATES) {
      const frag = creature(id, s);
      assert.ok(frag.includes('<path'), `${id}/${s} has no <path>`);
      const bytes = Buffer.byteLength(frag, 'utf8');
      assert.ok(bytes <= 3072, `${id}/${s} is ${bytes} bytes (> 3072)`);
      const problem = xmlProblem(creatureSvg(id, s, 40));
      assert.equal(problem, undefined, `${id}/${s} XML issue: ${problem}`);
    }
  }
});

test('every moving prop class has an animation rule in ART_CSS', () => {
  for (const id of IDS) {
    const classes = [...creature(id, 'playing').matchAll(/<g class="([a-z0-9]+)"/g)].map(m => m[1]);
    for (const prop of classes.filter(c => !['bd', 'la', 'lb'].includes(c))) {
      assert.ok(ART_CSS.includes(`.c-${id}.run .${prop}`), `${id}.${prop} missing CSS animation`);
    }
  }
});

test('sceneSvg draws valid XML with amber waiting spotlight and reduced-motion', () => {
  const crew = [
    { cast: 'racer', state: 'done', no: 1 },
    { cast: 'chef', state: 'playing', no: 2 },
    { cast: 'engineer', state: 'waiting', no: 3 },
    { cast: 'painter', state: 'planned', no: 4 },
  ];
  const svg = sceneSvg('playing', crew);
  assert.equal(xmlProblem(svg), undefined);
  assert.ok(svg.includes('data-beam="amber"'));
  assert.ok(svg.includes('data-beam="cyan"'));
  assert.ok(svg.includes('data-no="3"'));
  assert.ok(svg.includes('prefers-reduced-motion'));
});

test('orrerySvg renders valid XML, deduplicated <defs> sprites, interactive pods, and amber beacon', () => {
  const rows = [
    { id: 'w1', cast: 'racer', state: 'done', taskNo: 1, title: 'Lint' },
    { id: 'w2', cast: 'chef', state: 'playing', taskNo: 2, title: 'Build API' },
    { id: 'w3', cast: 'chef', state: 'playing', taskNo: 3, title: 'Build UI' },
    { id: 'w4', cast: 'engineer', state: 'waiting', taskNo: 4, title: 'Fix race' },
    { id: 'plan-5', cast: 'astronaut', state: 'planned', taskNo: 5, title: 'Final review' },
  ];
  const svg = orrerySvg('playing', rows);
  assert.equal(xmlProblem(svg), undefined);
  assert.ok(svg.includes('data-worker-id="w2"'));
  assert.ok(svg.includes('data-worker-id="w4"'));
  assert.ok(svg.includes('data-beam="amber"'));
  // Deduplication: two chefs share one <image id="sp-chef"> in <defs>
  const chefDefs = svg.match(/id="sp-chef"/g) ?? [];
  assert.equal(chefDefs.length, 1);
  assert.ok(spriteUri('orca', 'waiting').startsWith('data:image/webp;base64,'));
  assert.ok(spriteUri('orca', 'done').startsWith('data:image/webp;base64,'));
});
