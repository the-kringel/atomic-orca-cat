import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const text = readFileSync(new URL('../skills/orca/SKILL.md', import.meta.url), 'utf8');
const [, front = '', body = ''] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];

test('the playbook stays within 150 lines', () => {
  const lines = text.split(/\r?\n/).length;
  assert.ok(lines <= 150, `SKILL.md has ${lines} lines (limit 150)`);
});

test('frontmatter is valid for Antigravity /orca slash command', () => {
  assert.match(front, /^name: orca$/m);
  assert.match(front, /^disable-model-invocation: true$/m);
  assert.match(front, /^description: .+/m);
});

test('playbook names every Antigravity seat and the score tool', () => {
  for (const seat of ['racer', 'spark', 'chef', 'engineer', 'detective', 'astronaut', 'image-generator', 'research']) {
    assert.match(body, new RegExp(`\`${seat}\``), `missing seat ${seat}`);
  }
  assert.match(body, /score/);
  assert.match(body, /atomic-orca-cat_stage/);
});

test('playbook uses Antigravity tools, not Claude-only tools', () => {
  assert.doesNotMatch(body, /\b(TodoWrite|mcp__the-orca__score|ExitPlanMode)\b/);
});
