import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { clearTranscriptCache, resolveCompactTranscriptPath, summarizeTranscript } from '../lib/transcript.mjs';

test('resolveCompactTranscriptPath prefers compact transcript.jsonl sibling over transcript_full.jsonl', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-tr-full-'));
  const full = join(dir, 'transcript_full.jsonl');
  const compact = join(dir, 'transcript.jsonl');
  try {
    writeFileSync(full, '', 'utf8');
    assert.equal(resolveCompactTranscriptPath(full), full);
    writeFileSync(compact, '', 'utf8');
    assert.equal(resolveCompactTranscriptPath(full), compact);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('summarizes Antigravity transcript.jsonl steps, tokens, doing, and question state', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-tr-'));
  const file = join(dir, 'transcript.jsonl');
  try {
    const lines = [
      JSON.stringify({ step_index: 0, type: 'USER_INPUT', status: 'DONE' }),
      JSON.stringify({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        model: 'Gemini Neon (High)',
        input_tokens: 1200,
        output_tokens: 250,
        cache_read_tokens: 800,
        thinking: '**Inspecting parser**\nChecking edge cases.',
        tool_calls: [{ name: 'edit_file', args: { Path: '"c:\\repo\\lib\\stage.mjs"' } }],
      }),
      JSON.stringify({
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        model: 'Gemini Neon (High)',
        input_tokens: 300,
        output_tokens: 40,
        content: 'Should I overwrite the existing config file?',
      }),
    ].join('\n');
    writeFileSync(file, lines, 'utf8');

    const res = summarizeTranscript(file);
    assert.equal(res.model, 'Gemini Neon (High)');
    assert.equal(res.stepCount, 3);
    assert.equal(res.doing, 'Edit stage.mjs');
    assert.deepEqual(res.tokens, { input: 1500, output: 290, cacheRead: 800 });
    assert.equal(res.ended, true);
    assert.equal(res.asksUser, 'Should I overwrite the existing config file?');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('incremental cursor accumulates exact tokens across appends and resets on rewrite', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-tr-inc-'));
  const file = join(dir, 'transcript.jsonl');
  try {
    clearTranscriptCache();
    writeFileSync(
      file,
      JSON.stringify({ step_index: 0, type: 'PLANNER_RESPONSE', status: 'DONE', input_tokens: 100, output_tokens: 20, cache_read_tokens: 10 }) + '\n',
      'utf8',
    );
    const r1 = summarizeTranscript(file);
    assert.deepEqual(r1.tokens, { input: 100, output: 20, cacheRead: 10 });
    assert.equal(r1.stepCount, 1);

    appendFileSync(
      file,
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', status: 'DONE', input_tokens: 250, output_tokens: 45, cache_read_tokens: 5 }) + '\n',
      'utf8',
    );
    const r2 = summarizeTranscript(file);
    assert.deepEqual(r2.tokens, { input: 350, output: 65, cacheRead: 15 });
    assert.equal(r2.stepCount, 2);

    // Truncate / rewrite smaller file -> cursor must reset cleanly
    writeFileSync(
      file,
      JSON.stringify({ step_index: 0, type: 'PLANNER_RESPONSE', status: 'DONE', input_tokens: 50, output_tokens: 5 }) + '\n',
      'utf8',
    );
    const r3 = summarizeTranscript(file);
    assert.deepEqual(r3.tokens, { input: 50, output: 5, cacheRead: 0 });
    assert.equal(r3.stepCount, 1);
  } finally {
    clearTranscriptCache();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('marks subagent ended when final tool call is send_message followed by GENERIC DONE', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-tr-send-'));
  const file = join(dir, 'transcript.jsonl');
  try {
    clearTranscriptCache();
    writeFileSync(
      file,
      [
        JSON.stringify({
          step_index: 0,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          tool_calls: [{ name: 'send_message', args: {} }],
        }),
        JSON.stringify({ step_index: 1, type: 'GENERIC', status: 'DONE' }),
      ].join('\n'),
      'utf8',
    );
    const res = summarizeTranscript(file);
    assert.equal(res.doing, 'send_message');
    assert.equal(res.ended, true);
  } finally {
    clearTranscriptCache();
    rmSync(dir, { recursive: true, force: true });
  }
});
