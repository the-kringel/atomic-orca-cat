import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pruneStaleState } from '../lib/state.mjs';

test('pruneStaleState deletes expired done/failed convs and old spawns while keeping fresh ones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-prune-'));
  try {
    const convsDir = join(dir, 'convs');
    const pendingDir = join(dir, 'spawns', 'pending');
    const childrenDir = join(dir, 'spawns', 'children');
    mkdirSync(convsDir, { recursive: true });
    mkdirSync(pendingDir, { recursive: true });
    mkdirSync(childrenDir, { recursive: true });

    const now = Date.parse('2026-12-21T12:00:00Z');
    const oldTs = now - 48 * 3600 * 1000;
    const freshTs = now - 5 * 60 * 1000;

    writeFileSync(join(convsDir, 'old-done.json'), JSON.stringify({ state: 'done', endedAt: oldTs }));
    writeFileSync(join(convsDir, 'fresh-done.json'), JSON.stringify({ state: 'done', endedAt: freshTs }));
    writeFileSync(join(convsDir, 'old-playing.json'), JSON.stringify({ state: 'playing', lastActiveAt: oldTs }));
    writeFileSync(join(pendingDir, 'old-pending.json'), JSON.stringify({ startedAt: oldTs }));
    writeFileSync(join(childrenDir, 'fresh-child.json'), JSON.stringify({ startedAt: freshTs }));

    const removed = pruneStaleState(dir, now, 24 * 3600 * 1000);
    assert.equal(removed, 2);
    assert.equal(existsSync(join(convsDir, 'old-done.json')), false);
    assert.equal(existsSync(join(pendingDir, 'old-pending.json')), false);
    assert.equal(existsSync(join(convsDir, 'fresh-done.json')), true);
    assert.equal(existsSync(join(convsDir, 'old-playing.json')), true);
    assert.equal(existsSync(join(childrenDir, 'fresh-child.json')), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
