import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const dir = new URL('../agents/', import.meta.url);
const agents = readdirSync(dir)
  .filter(f => f.endsWith('.md'))
  .map(f => ({ f, text: readFileSync(new URL(f, dir), 'utf8') }));

const ALLOWED_TOOLS = new Set([
  'read_file',
  'edit_file',
  'write_file',
  'run_command',
  'manage_task',
  'search_web',
  'send_message',
]);

function frontOf(text) {
  return /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
}

function toolsOf(front) {
  const m = /^tools:\r?\n((?:\s+-\s+\S+\r?\n?)+)/m.exec(front);
  if (!m) return [];
  return [...m[1].matchAll(/^\s+-\s+(\S+)/gm)].map(x => x[1]);
}

test('all 6 orchestra subagent files exist', () => {
  assert.deepEqual(
    agents.map(a => a.f).sort(),
    ['astronaut.md', 'chef.md', 'detective.md', 'engineer.md', 'racer.md', 'spark.md'],
  );
});

test('each subagent uses exact Antigravity tool names and isolation flags', () => {
  for (const { f, text } of agents) {
    const front = frontOf(text);
    assert.match(front, /^subagent: true$/m, `${f} missing subagent: true`);
    assert.match(front, /^mainAgent: false$/m, `${f} missing mainAgent: false`);
    assert.match(front, /^inheritMcp: false$/m, `${f} missing inheritMcp: false`);
    assert.match(front, /^inheritCustomizations: false$/m, `${f} missing inheritCustomizations: false`);

    const tools = toolsOf(front);
    assert.equal(tools.length, ALLOWED_TOOLS.size, `${f} tools count mismatch`);
    for (const t of tools) {
      assert.ok(ALLOWED_TOOLS.has(t), `${f} has disallowed/unmapped tool ${t}`);
    }
  }
});

test('each subagent enforces brief discipline, no screens, and hang reporting', () => {
  for (const { f, text } of agents) {
    assert.match(text, /Work from the brief/, f);
    assert.match(text, /no app, browser or desktop control/, f);
    assert.match(text, /hangs is a finding/, f);
  }
});
