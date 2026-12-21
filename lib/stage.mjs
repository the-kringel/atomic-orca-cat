// The Stage model: pure function combining the conductor's score with live worker facts.
// Zero I/O, zero dependencies.

import { castOf } from './cast.mjs';

export const STALL_MS = 600_000;
export const MAX_ART = 8;

const RANK = { waiting: 0, playing: 1, planned: 2, done: 3, failed: 3 };

function castFor(f, planned) {
  if (f.id === 'main') return 'orca';
  if (f.kind === 'painter') return 'painter';
  if (f.model || f.type) return castOf({ model: f.model, effort: f.effort, type: f.type, kind: f.kind });
  return planned ?? 'pirate';
}

function depthOf(f, byId) {
  let depth = 0;
  for (let p = f.parentId; p && byId.has(p) && depth < 10; p = byId.get(p).parentId) depth++;
  return depth;
}

function rowOf(f, now, byId, task, taskNo) {
  return {
    id: f.id,
    rawId: f.rawId || f.id,
    kind: f.kind || 'subagent',
    title: f.title,
    cast: castFor(f, task?.player),
    model: f.model,
    effort: f.effort,
    state: f.state,
    isStalled: f.state === 'playing' && now - (f.lastActiveAt ?? now) > STALL_MS,
    doing: f.doing,
    waitingFor: f.waitingFor,
    startedAt: f.startedAt,
    endedAt: f.endedAt,
    tokens: f.tokens,
    depth: depthOf(f, byId),
    branch: f.branch,
    error: f.error,
    isQuotaError: Boolean(f.isQuotaError),
    after: task?.after,
    hasArt: false,
    taskNo,
  };
}

const normTitle = s => String(s || '').trim().toLowerCase();

export function buildStage({ now, score, facts = [] }) {
  const tasks = score?.tasks ?? [];
  const exactTitles = new Set(tasks.map(t => t.title));
  const lowerTitles = new Set(tasks.map(t => normTitle(t.title)));
  const byId = new Map(facts.map(f => [f.id, f]));

  // A new flow starts clean: workers that finished before it began leave the stage.
  const flowAt = score?.startedAt ?? 0;
  const activeFacts = facts.filter(
    f => f.state === 'playing' || f.state === 'waiting' || (f.endedAt ?? f.lastActiveAt ?? 0) > flowAt,
  );

  // A task's seat: waiting run first, else newest run (return rounds reuse the title).
  const latest = new Map();
  for (const f of activeFacts) {
    const key = exactTitles.has(f.title)
      ? f.title
      : lowerTitles.has(normTitle(f.title))
        ? tasks.find(t => normTitle(t.title) === normTitle(f.title))?.title
        : undefined;
    if (!key) continue;
    const prev = latest.get(key);
    const wins =
      !prev ||
      ((prev.state === 'waiting') !== (f.state === 'waiting')
        ? f.state === 'waiting' || !prev
        : (f.startedAt ?? 0) >= (prev.startedAt ?? 0));
    if (wins) latest.set(key, f);
  }
  const seated = new Set([...latest.values()].map(f => f.id));

  const isFlowFinished = Boolean(score?.isFinished);

  const doneTaskNos = new Set();
  tasks.forEach((t, i) => {
    const f = latest.get(t.title);
    if (f?.state === 'done' || isFlowFinished) doneTaskNos.add(i + 1);
  });

  const planned = tasks.map((t, i) => {
    const f = latest.get(t.title);
    const blockedBy = (t.after || []).filter(n => !doneTaskNos.has(n));
    const isReady = blockedBy.length === 0;
    if (f) {
      const normalized =
        isFlowFinished && f.state === 'playing'
          ? { ...f, state: 'done', endedAt: f.endedAt ?? f.lastActiveAt ?? now }
          : f;
      return rowOf(normalized, now, byId, t, i + 1);
    }
    return {
      id: `plan:${i + 1}`,
      rawId: `plan:${i + 1}`,
      kind: 'planned',
      title: t.title,
      cast: t.player,
      state: isFlowFinished ? 'done' : 'planned',
      isStalled: false,
      endedAt: isFlowFinished ? score?.finishedAt ?? now : undefined,
      depth: 0,
      after: t.after,
      blockedBy,
      isReady,
      hasArt: false,
      taskNo: i + 1,
    };
  });

  const extra = activeFacts
    .filter(
      f =>
        (!exactTitles.has(f.title) && !lowerTitles.has(normTitle(f.title))) ||
        (!seated.has(f.id) && (f.state === 'playing' || f.state === 'waiting')),
    )
    .map(f => rowOf(f, now, byId));

  const rows = [...planned, ...extra].sort(
    (a, b) =>
      RANK[a.state] - RANK[b.state] ||
      (a.state === 'planned' ? a.taskNo - b.taskNo : 0) ||
      (RANK[a.state] === 3
        ? (b.endedAt ?? 0) - (a.endedAt ?? 0)
        : (a.startedAt ?? 0) - (b.startedAt ?? 0)),
  );
  rows.forEach((r, i) => {
    r.hasArt = i < MAX_ART;
  });

  const count = s => rows.filter(r => r.state === s).length;
  const done = count('done');
  const total = tasks.length || rows.filter(r => r.id !== 'main').length;
  const counts = {
    playing: count('playing'),
    waiting: count('waiting'),
    done,
    failed: count('failed'),
    planned: count('planned'),
    total,
    accepted: score ? Math.min(score.accepted ?? 0, total) : done,
  };

  const waiting = rows.filter(r => r.state === 'waiting');
  const tally = `♪ ${counts.playing} playing · ✓ ${counts.accepted}/${counts.total}`;
  const named = waiting.find(r => r.id !== 'main') ?? waiting[0];
  const headline = waiting.length
    ? `✋ ${named.title} needs you${waiting.length > 1 ? ` +${waiting.length - 1}` : ''} · ${tally}`
    : tally;

  const totalTokens = activeFacts.reduce(
    (acc, f) => {
      if (!f.tokens) return acc;
      acc.input += f.tokens.input || 0;
      acc.output += f.tokens.output || 0;
      acc.cacheRead += f.tokens.cacheRead || 0;
      return acc;
    },
    { input: 0, output: 0, cacheRead: 0 },
  );

  const alerts = rows.filter(r => r.isQuotaError || r.state === 'failed');

  return {
    rows,
    bar: [...planned, ...extra].map(r => ({ state: r.state, title: r.title })),
    counts,
    headline,
    totalTokens,
    alerts,
  };
}
