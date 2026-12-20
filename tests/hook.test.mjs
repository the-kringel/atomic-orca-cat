import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const HOOK = resolve('scripts/orca-hook.mjs');

function runHook(event, payload, home) {
  return execFileSync('node', [HOOK, ...(event ? [event] : [])], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    env: { ...process.env, ORCA_CAT_HOME: home },
    encoding: 'utf8',
  });
}

test('PreToolUse writes ZERO bytes to stdout; non-PreToolUse writes {}', () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-hook-'));
  try {
    const preOut = runHook('PreToolUse', {
      conversationId: 'conv-1',
      toolCall: { id: 't1', name: 'run_command', args: { CommandLine: 'npm test' } },
      lastUserInput: 'SECRET_PROMPT_DO_NOT_SAVE',
    }, home);
    assert.equal(preOut, '');

    const postOut = runHook('PostToolUse', {
      conversationId: 'conv-1',
      toolCall: { id: 't1', name: 'run_command' },
      result: 'ok',
    }, home);
    assert.equal(postOut, '{}');

    const startOut = runHook('SessionStart', { conversationId: 'conv-1', modelName: 'Gemini Neon (XHigh)' }, home);
    assert.equal(startOut, '{}');

    const convJson = readFileSync(join(home, 'convs', 'conv-1.json'), 'utf8');
    assert.doesNotMatch(convJson, /SECRET_PROMPT_DO_NOT_SAVE/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('malformed stdin fails open with exit 0', () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-hook-bad-'));
  try {
    const out = runHook('PreToolUse', '{not valid json', home);
    assert.equal(out, '');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('links invoke_subagent PreToolUse + PostToolUse UUID and captures update_steps', () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-hook-spawn-'));
  try {
    const childUuid = '12345678-1234-4234-8234-1234567890ab';
    runHook('PreToolUse', {
      conversationId: 'root-1',
      toolCall: {
        id: 'call-1',
        name: 'invoke_subagent',
        args: { Role: 'Build parser', TypeName: 'chef', Model: 'Gemini Neon (Medium)', Workspace: 'branch' },
      },
    }, home);
    runHook('PostToolUse', {
      conversationId: 'root-1',
      toolCall: { id: 'call-1', name: 'invoke_subagent' },
      result: `Created subagent {"conversationId":"${childUuid}"}`,
    }, home);
    runHook('PreToolUse', {
      conversationId: 'root-1',
      toolCall: {
        id: 'call-2',
        name: 'update_steps',
        args: { steps: [{ title: 'Step one', status: 'done' }, { title: 'Step two', status: 'in_progress' }] },
      },
    }, home);

    const child = JSON.parse(readFileSync(join(home, 'spawns', 'children', `${childUuid}.json`), 'utf8'));
    assert.equal(child.role, 'Build parser');
    assert.equal(child.type, 'chef');
    assert.equal(child.workspace, 'branch');

    const steps = JSON.parse(readFileSync(join(home, 'steps', 'root-1.json'), 'utf8'));
    assert.equal(steps.length, 2);
    assert.equal(steps[1].status, 'in_progress');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
