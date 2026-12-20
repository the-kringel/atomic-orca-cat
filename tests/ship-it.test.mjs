import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const HOOK = resolve('scripts/ship-it-hook.mjs');

function runHook(payload, home) {
  return execFileSync('node', [HOOK], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    env: { ...process.env, ORCA_CAT_HOME: home },
    encoding: 'utf8',
  });
}

const CASES = [
  [true, 'ship it'],
  [true, 'Ship it!'],
  [true, 'Looks good, SHIP IT 🚀'],
  [true, 'fix the slider and then ship this'],
  [true, "Don't wait for me, ship it"],
  [true, 'do not ask again, just ship it'],
  [true, 'great\nship it\n<pasted_content id="1">log</pasted_content>'],
  [false, "don't ship it yet"],
  [false, 'don\u2019t ship it'],
  [false, 'do not ship this'],
  [false, 'how does the shipping cost work?'],
  [false, 'the relationship it has with main'],
  [false, 'what does this say?\n<pasted_content id="1">ship it</pasted_content>'],
  [false, '<task-notification>agent says ship it</task-notification>'],
  [false, 'rename the `ship it` label'],
  [false, '> ship it\nwho wrote that?'],
  [false, ''],
];

test('ship-it-hook fires on all positive cases and stays silent on all negative cases', () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-ship-'));
  try {
    for (const [want, lastUserInput] of CASES) {
      const out = JSON.parse(runHook({ invocationNum: 0, conversationId: 'main-1', lastUserInput }, home));
      const got = Boolean(out.injectSteps?.[0]?.systemMessage?.systemMessage?.includes('ship-it skill'));
      assert.equal(got, want, `case ${JSON.stringify(lastUserInput)}`);
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('ship-it-hook debounces invocationNum > 0, skips child subagents, and fails open on bad JSON', () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-ship-edge-'));
  try {
    const inv1 = JSON.parse(runHook({ invocationNum: 1, conversationId: 'main-1', lastUserInput: 'ship it' }, home));
    assert.deepEqual(inv1, {});

    const childDir = join(home, 'spawns', 'children');
    mkdirSync(childDir, { recursive: true });
    writeFileSync(join(childDir, 'child-1.json'), JSON.stringify({ parentId: 'main-1' }), 'utf8');
    const childOut = JSON.parse(runHook({ invocationNum: 0, conversationId: 'child-1', lastUserInput: 'ship it' }, home));
    assert.deepEqual(childOut, {});

    const bad = JSON.parse(runHook('{bad json', home));
    assert.deepEqual(bad, {});
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('skills/ship-it/SKILL.md has valid frontmatter and required sections', () => {
  const text = readFileSync(new URL('../skills/ship-it/SKILL.md', import.meta.url), 'utf8');
  assert.match(text, /^name: ship-it$/m);
  assert.doesNotMatch(text, /^disable-model-invocation: true$/m);
  assert.match(text, /## 1\. Find the route/);
  assert.match(text, /## When to stop/);
});
