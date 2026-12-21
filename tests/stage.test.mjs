import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ART, STALL_MS, buildStage } from '../lib/stage.mjs';

const NOW = Date.parse('2026-12-20T12:00:00Z');
const MIN = 60_000;

const score = (tasks, accepted = 0) => ({ title: 'Flow', phase: 'play', tasks, accepted, isFinished: false });
const task = (title, player = 'chef', kind = 'subagent') => ({ title, player, kind });
const fact = (id, title, over = {}) => ({
  id,
  kind: 'subagent',
  title,
  model: 'Gemini Neon (Medium)',
  effort: 'medium',
  state: 'playing',
  startedAt: NOW - 5 * MIN,
  lastActiveAt: NOW - MIN,
  ...over,
});

test('planned tasks sit dimmed in order and match live workers by title', () => {
  const s = buildStage({
    now: NOW,
    score: score([task('Build API', 'chef'), task('Write tests', 'racer')]),
    facts: [fact('a1', 'Build API')],
  });
  assert.deepEqual(
    s.rows.map(r => [r.title, r.state, r.cast, r.taskNo]),
    [
      ['Build API', 'playing', 'chef', 1],
      ['Write tests', 'planned', 'racer', 2],
    ],
  );
});

test('ordering: waiting first, playing, planned, then done/failed newest first', () => {
  const s = buildStage({
    now: NOW,
    score: score([task('P1'), task('Play'), task('Wait')]),
    facts: [
      fact('d1', 'Old done', { state: 'done', endedAt: NOW - 20 * MIN }),
      fact('pl', 'Play'),
      fact('f1', 'New failed', { state: 'failed', endedAt: NOW - MIN }),
      fact('w', 'Wait', { state: 'waiting', waitingFor: 'ask_question' }),
    ],
  });
  assert.deepEqual(
    s.rows.map(r => r.title),
    ['Wait', 'Play', 'P1', 'New failed', 'Old done'],
  );
  assert.ok(s.headline.startsWith('✋ Wait needs you'));
});

test('stall detection, MAX_ART cap, and token aggregation', () => {
  const facts = Array.from({ length: 10 }, (_, i) =>
    fact(`p${i}`, `Play ${i}`, {
      lastActiveAt: i === 0 ? NOW - STALL_MS - 1000 : NOW - 1000,
      tokens: { input: 100, output: 50, cacheRead: 25 },
    }),
  );
  facts.push(fact('w1', 'Wait 1', { state: 'waiting' }));
  const s = buildStage({ now: NOW, score: null, facts });
  assert.equal(s.rows.filter(r => r.hasArt).length, MAX_ART);
  assert.equal(s.rows.find(r => r.title === 'Play 0')?.isStalled, true);
  assert.equal(s.rows.find(r => r.title === 'Wait 1')?.hasArt, true);
  assert.deepEqual(s.totalTokens, { input: 1000, output: 500, cacheRead: 250 });
});

test('blockedBy, isReady, and actionable alerts for waiting/failed/quota rows', () => {
  const s = buildStage({
    now: NOW,
    score: score([
      { title: 'Step 1', player: 'racer', kind: 'subagent' },
      { title: 'Step 2', player: 'chef', kind: 'subagent', after: [1] },
      { title: 'Step 3', player: 'spark', kind: 'subagent' },
    ]),
    facts: [
      fact('f1', 'Step 1', { state: 'failed', isQuotaError: true, waitingFor: 'HTTP 429 quota exceeded' }),
    ],
  });
  const step2 = s.rows.find(r => r.title === 'Step 2');
  const step3 = s.rows.find(r => r.title === 'Step 3');
  assert.deepEqual(step2.blockedBy, [1]);
  assert.equal(step2.isReady, false);
  assert.deepEqual(step3.blockedBy, []);
  assert.equal(step3.isReady, true);
  assert.equal(s.alerts.length, 1);
  assert.equal(s.alerts[0].id, 'f1');
  assert.equal(s.alerts[0].isQuotaError, true);
});

test('finished score docks stale playing workers and resolves planned tasks to done', () => {
  const s = buildStage({
    now: NOW,
    score: {
      title: 'Done Flow',
      phase: 'close',
      tasks: [
        { title: 'Subtask 1', player: 'chef', kind: 'subagent' },
        { title: 'Subtask 2', player: 'racer', kind: 'subagent', after: [1] },
      ],
      accepted: 2,
      isFinished: true,
      finishedAt: NOW - 1000,
    },
    facts: [fact('w1', 'Subtask 1', { state: 'playing' })],
  });
  assert.equal(s.counts.playing, 0);
  assert.equal(s.counts.planned, 0);
  assert.equal(s.counts.done, 2);
  assert.deepEqual(
    s.rows.map(r => [r.title, r.state]),
    [
      ['Subtask 2', 'done'],
      ['Subtask 1', 'done'],
    ],
  );
});
