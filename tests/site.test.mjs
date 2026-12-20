import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

test('docs/cast.svg and crew badges render without undefined attributes', () => {
  const poster = readFileSync(resolve('docs/cast.svg'), 'utf8');
  assert.equal(poster.includes('undefined'), false, 'docs/cast.svg contains undefined');
  const badges = readdirSync(resolve('docs/cast')).filter(f => f.endsWith('.svg'));
  assert.equal(badges.length, 9);
  for (const b of badges) {
    const svg = readFileSync(resolve('docs/cast', b), 'utf8');
    assert.equal(svg.includes('undefined'), false, `docs/cast/${b} contains undefined`);
  }
});

test('site/build.mjs assembles _site with index, styles, script, and all sprites', () => {
  execFileSync(process.execPath, [resolve('site/build.mjs')], { stdio: 'pipe' });
  for (const rel of [
    '_site/.nojekyll',
    '_site/index.html',
    '_site/styles.css',
    '_site/app.js',
    '_site/assets/atomic-orca-cat.jpg',
    '_site/assets/logo.png',
    '_site/assets/cast.svg',
    '_site/assets/sprites/orca.webp',
    '_site/assets/sprites/chef.webp',
  ]) {
    assert.equal(existsSync(resolve(rel)), true, `missing built site file: ${rel}`);
  }
  const sprites = readdirSync(resolve('_site/assets/sprites')).filter(f => f.endsWith('.webp'));
  assert.equal(sprites.length, 12);
});
